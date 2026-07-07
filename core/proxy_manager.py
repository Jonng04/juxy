import datetime
import os
import time
from typing import Optional

import httpx

from core.database import load_proxy_providers, save_proxy_providers, load_accounts, save_accounts
from core.settings import settings
from core.env import get_required_bool_env

IP_CHECK_URLS = [
    "https://ipwho.is/",
    "https://api.ipify.o    rg?format=json",
    "https://ifconfig.me/ip",
]


def _now_iso() -> str:
    return datetime.datetime.utcnow().replace(microsecond=0).isoformat() + "Z"


def _clean_proxy_url(value: str) -> str:
    raw = str(value or "").strip()
    if not raw:
        return ""

    # Already has a scheme: http://, https://, socks5://...
    if "://" in raw:
        return raw

    # user:pass@host:port -> http://user:pass@host:port
    if "@" in raw:
        return f"http://{raw}"

    parts = raw.split(":")
    # host:port:user:pass -> http://user:pass@host:port
    if len(parts) == 4:
        host, port, user, password = [part.strip() for part in parts]
        if host and port and user and password:
            return f"http://{user}:{password}@{host}:{port}"

    # host:port -> http://host:port
    if len(parts) == 2:
        host, port = [part.strip() for part in parts]
        if host and port:
            return f"http://{host}:{port}"

    return raw


def _update_account(account: dict):
    accounts = load_accounts()
    idx = next((i for i, a in enumerate(accounts) if a.get("id") == account.get("id")), None)
    if idx is not None:
        accounts[idx] = account
    else:
        accounts.append(account)
    save_accounts(accounts)


def build_client_kwargs(timeout=30.0, proxy_url: str = "") -> dict:
    verify_ssl = get_required_bool_env("SSL_VERIFY")
    kwargs = {
        "timeout": timeout,
        "verify": verify_ssl,
    }
    proxy_url = _clean_proxy_url(proxy_url)
    if proxy_url:
        kwargs["proxy"] = proxy_url
    return kwargs


def build_default_client_kwargs(timeout=30.0) -> dict:
    return build_client_kwargs(timeout=timeout, proxy_url=settings.get("proxyURL"))


async def build_account_client_kwargs(account: dict, timeout=30.0) -> dict:
    proxy_url = await get_account_proxy_url(account)
    return build_client_kwargs(timeout=timeout, proxy_url=proxy_url)


def normalize_proxy_provider(raw: dict) -> dict:
    raw = raw or {}
    proxy_url = _clean_proxy_url(raw.get("proxyURL") or raw.get("currentProxyURL") or raw.get("url"))
    return {
        "id": str(raw.get("id") or os.urandom(8).hex()),
        "name": str(raw.get("name") or "Manual Proxy").strip(),
        "type": "manual",
        "proxyURL": proxy_url,
        "currentProxyURL": proxy_url,
        "note": str(raw.get("note") or "").strip(),
        "active": bool(raw.get("active", True)),
        "lastPublicIP": str(raw.get("lastPublicIP") or "").strip(),
        "lastCountry": str(raw.get("lastCountry") or "").strip(),
        "lastCountryCode": str(raw.get("lastCountryCode") or "").strip(),
        "lastError": str(raw.get("lastError") or "").strip(),
        "lastTestAt": str(raw.get("lastTestAt") or "").strip(),
        "lastTestSuccess": bool(raw.get("lastTestSuccess", False)),
        "lastLatencyMs": int(raw.get("lastLatencyMs") or 0),
        "createdAt": str(raw.get("createdAt") or _now_iso()),
        "updatedAt": str(raw.get("updatedAt") or _now_iso()),
    }


def migrate_proxy_providers() -> bool:
    proxy_providers = load_proxy_providers()
    changed = False
    for index, item in enumerate(list(proxy_providers)):
        normalized = normalize_proxy_provider(item)
        if normalized != item:
            proxy_providers[index] = normalized
            changed = True
    if changed:
        save_proxy_providers(proxy_providers)
    return changed


def _persist_provider(provider: dict):
    proxy_providers = load_proxy_providers()
    existing = next((i for i, item in enumerate(proxy_providers) if item.get("id") == provider.get("id")), None)
    if existing is None:
        proxy_providers.append(provider)
    else:
        proxy_providers[existing] = provider
    save_proxy_providers(proxy_providers)


def _sync_provider_accounts(provider: dict):
    accounts = load_accounts()
    changed = False
    for account in accounts:
        if account.get("proxyProviderId") == provider.get("id"):
            account["currentProxyURL"] = provider.get("proxyURL") or ""
            changed = True
    if changed:
        save_accounts(accounts)


def _extract_ip_metadata(response: httpx.Response) -> dict:
    text = response.text.strip()
    try:
        data = response.json()
        public_ip = str(data.get("ip") or data.get("origin") or text).strip()
        country = str(data.get("country") or data.get("country_name") or "").strip()
        country_code = str(data.get("country_code") or data.get("countryCode") or "").strip()
        return {
            "publicIP": public_ip,
            "country": country,
            "countryCode": country_code,
        }
    except Exception:
        return {"publicIP": text, "country": "", "countryCode": ""}


async def test_proxy_url(proxy_url: str) -> dict:
    proxy_url = _clean_proxy_url(proxy_url)
    if not proxy_url:
        return {"success": False, "error": "Proxy URL is required"}

    started = time.perf_counter()
    last_error = ""
    for url in IP_CHECK_URLS:
        try:
            async with httpx.AsyncClient(**build_client_kwargs(timeout=15.0, proxy_url=proxy_url)) as client:
                response = await client.get(url, headers={"User-Agent": "kiro-account-pool/1.0"})
                if response.status_code >= 400:
                    last_error = f"HTTP {response.status_code}: {response.text[:200]}"
                    continue
                latency_ms = int((time.perf_counter() - started) * 1000)
                metadata = _extract_ip_metadata(response)
                return {
                    "success": True,
                    **metadata,
                    "latencyMs": latency_ms,
                }
        except Exception as exc:
            last_error = str(exc)
    return {"success": False, "error": last_error or "Proxy test failed"}


async def test_proxy_provider(provider: dict) -> dict:
    provider = normalize_proxy_provider(provider)
    result = await test_proxy_url(provider.get("proxyURL"))
    provider["lastTestAt"] = _now_iso()
    provider["updatedAt"] = provider["lastTestAt"]
    provider["lastTestSuccess"] = bool(result.get("success"))
    provider["lastLatencyMs"] = int(result.get("latencyMs") or 0)
    provider["lastPublicIP"] = str(result.get("publicIP") or "").strip()
    provider["lastCountry"] = str(result.get("country") or "").strip()
    provider["lastCountryCode"] = str(result.get("countryCode") or "").strip()
    provider["lastError"] = "" if result.get("success") else str(result.get("error") or "Proxy test failed")
    provider["currentProxyURL"] = provider.get("proxyURL") or ""
    _persist_provider(provider)
    _sync_provider_accounts(provider)
    return provider


async def rotate_proxy_provider(provider: dict, force: bool = False) -> dict:
    # Backward-compatible alias: manual proxies do not rotate, they are tested.
    return await test_proxy_provider(provider)


async def get_provider_status(provider: dict) -> dict:
    return normalize_proxy_provider(provider)


async def ensure_provider_ready(provider_id: str) -> Optional[dict]:
    proxy_providers = load_proxy_providers()
    provider = next((item for item in proxy_providers if item.get("id") == provider_id), None)
    if not provider:
        return None
    provider = normalize_proxy_provider(provider)
    if not provider.get("active") or not provider.get("proxyURL"):
        return None
    return provider


async def get_account_proxy_url(account: dict) -> str:
    direct_proxy = _clean_proxy_url(account.get("proxyURL"))
    if direct_proxy:
        return direct_proxy

    provider_id = str(account.get("proxyProviderId") or "").strip()
    if provider_id:
        provider = await ensure_provider_ready(provider_id)
        if provider and provider.get("proxyURL"):
            account["currentProxyURL"] = provider.get("proxyURL")
            _update_account(account)
            return provider.get("proxyURL")

    fallback_proxy = _clean_proxy_url(settings.get("proxyURL"))
    account["currentProxyURL"] = fallback_proxy
    _update_account(account)
    return fallback_proxy


async def sync_due_rotations() -> int:
    # Manual proxies do not have vendor rotation. Keep function for startup compatibility.
    return 0
