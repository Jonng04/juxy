import base64
import hashlib
import json
import secrets
import time
import uuid
from urllib.parse import urlencode, urlparse, parse_qs

import httpx
import asyncio

from core.proxy_manager import build_default_client_kwargs, build_account_client_kwargs

SCOPES = [
    "codewhisperer:completions",
    "codewhisperer:analysis",
    "codewhisperer:conversations",
    "codewhisperer:transformations",
    "codewhisperer:taskassist",
]
START_URL = "https://view.awsapps.com/start"
SOCIAL_REFRESH_URL = "https://prod.us-east-1.auth.desktop.kiro.dev/refreshToken"

builder_sessions = {}
iam_sso_sessions = {}
import random

def _cleanup_sessions():
    if random.random() < 0.1:
        now = int(time.time())
        for k in list(builder_sessions.keys()):
            if now > builder_sessions[k].get("expiresAt", 0):
                builder_sessions.pop(k, None)
        for k in list(iam_sso_sessions.keys()):
            if now > iam_sso_sessions[k].get("expiresAt", 0):
                iam_sso_sessions.pop(k, None)


def now_ts() -> int:
    return int(time.time())


def generate_machine_id() -> str:
    return str(uuid.uuid4())


def oidc_base(region: str) -> str:
    return f"https://oidc.{region or 'us-east-1'}.amazonaws.com"


async def register_oidc_client(region: str, start_url: str = START_URL, grant_types=None, redirect_uris=None, client_name: str = "Kiro") -> dict:
    grant_types = grant_types or ["urn:ietf:params:oauth:grant-type:device_code", "refresh_token"]
    payload = {
        "clientName": client_name,
        "clientType": "public",
        "scopes": SCOPES,
        "grantTypes": grant_types,
        "issuerUrl": start_url,
    }
    if redirect_uris:
        payload["redirectUris"] = redirect_uris
    async with httpx.AsyncClient(**build_default_client_kwargs(timeout=30.0)) as client:
        res = await client.post(f"{oidc_base(region)}/client/register", json=payload)
        if res.status_code != 200:
            raise RuntimeError(f"register client failed: {res.status_code} {res.text}")
        return res.json()


async def start_builder_id_login(region: str = "us-east-1") -> dict:
    _cleanup_sessions()
    reg = await register_oidc_client(region, START_URL)
    payload = {"clientId": reg["clientId"], "clientSecret": reg["clientSecret"], "startUrl": START_URL}
    async with httpx.AsyncClient(**build_default_client_kwargs(timeout=30.0)) as client:
        res = await client.post(f"{oidc_base(region)}/device_authorization", json=payload)
        if res.status_code != 200:
            raise RuntimeError(f"device authorization failed: {res.status_code} {res.text}")
        auth = res.json()
    session_id = str(uuid.uuid4())
    session = {
        "id": session_id,
        "clientId": reg["clientId"],
        "clientSecret": reg["clientSecret"],
        "deviceCode": auth["deviceCode"],
        "userCode": auth.get("userCode"),
        "verificationUri": auth.get("verificationUriComplete") or auth.get("verificationUri"),
        "interval": auth.get("interval") or 5,
        "expiresAt": now_ts() + int(auth.get("expiresIn") or 600),
        "region": region or "us-east-1",
    }
    builder_sessions[session_id] = session
    return session


async def poll_builder_id_auth(session_id: str) -> dict:
    session = builder_sessions.get(session_id)
    if not session:
        raise RuntimeError("session not found or expired")
    if now_ts() > session["expiresAt"]:
        builder_sessions.pop(session_id, None)
        raise RuntimeError("authorization expired")
    payload = {
        "clientId": session["clientId"],
        "clientSecret": session["clientSecret"],
        "grantType": "urn:ietf:params:oauth:grant-type:device_code",
        "deviceCode": session["deviceCode"],
    }
    async with httpx.AsyncClient(**build_default_client_kwargs(timeout=30.0)) as client:
        res = await client.post(f"{oidc_base(session['region'])}/token", json=payload)
    if res.status_code == 200:
        data = res.json()
        builder_sessions.pop(session_id, None)
        account = normalize_account({
            "accessToken": data.get("accessToken"),
            "refreshToken": data.get("refreshToken"),
            "clientId": session["clientId"],
            "clientSecret": session["clientSecret"],
            "region": session["region"],
            "expiresAt": now_ts() + int(data.get("expiresIn") or 3600),
            "authMethod": "idc",
            "provider": "BuilderId",
        })
        return {"status": "completed", "account": account}
    if res.status_code == 400:
        err = res.json().get("error", "")
        if err in ("authorization_pending", "slow_down"):
            return {"status": err, "interval": session.get("interval", 5)}
        if err == "expired_token":
            builder_sessions.pop(session_id, None)
    raise RuntimeError(f"token request failed: {res.status_code} {res.text}")


def _pkce_pair() -> tuple[str, str]:
    verifier = base64.urlsafe_b64encode(secrets.token_bytes(48)).decode().rstrip("=")
    digest = hashlib.sha256(verifier.encode()).digest()
    challenge = base64.urlsafe_b64encode(digest).decode().rstrip("=")
    return verifier, challenge


async def start_iam_sso_login(start_url: str, region: str = "us-east-1") -> dict:
    _cleanup_sessions()
    redirect_uri = "http://127.0.0.1/oauth/callback"
    reg = await register_oidc_client(region, start_url, ["authorization_code", "refresh_token"], [redirect_uri])
    verifier, challenge = _pkce_pair()
    state = str(uuid.uuid4())
    params = {
        "response_type": "code",
        "client_id": reg["clientId"],
        "redirect_uri": redirect_uri,
        "scopes": " ".join(SCOPES),
        "state": state,
        "code_challenge": challenge,
        "code_challenge_method": "S256",
    }
    session_id = str(uuid.uuid4())
    iam_sso_sessions[session_id] = {
        "clientId": reg["clientId"],
        "clientSecret": reg["clientSecret"],
        "codeVerifier": verifier,
        "state": state,
        "region": region,
        "startUrl": start_url,
        "redirectUri": redirect_uri,
        "expiresAt": now_ts() + 600,
    }
    return {"sessionId": session_id, "authorizeUrl": f"{oidc_base(region)}/authorize?{urlencode(params)}", "expiresIn": 600}


async def complete_iam_sso_login(session_id: str, callback_url: str) -> dict:
    session = iam_sso_sessions.get(session_id)
    if not session:
        raise RuntimeError("session not found or expired")
    if now_ts() > session["expiresAt"]:
        iam_sso_sessions.pop(session_id, None)
        raise RuntimeError("session expired")
    parsed = urlparse(callback_url)
    query = parse_qs(parsed.query)
    if query.get("error"):
        raise RuntimeError(f"authorization failed: {query['error'][0]}")
    if (query.get("state") or [""])[0] != session["state"]:
        raise RuntimeError("state mismatch")
    code = (query.get("code") or [""])[0]
    if not code:
        raise RuntimeError("missing authorization code")
    payload = {
        "clientId": session["clientId"],
        "clientSecret": session["clientSecret"],
        "grantType": "authorization_code",
        "redirectUri": session["redirectUri"],
        "code": code,
        "codeVerifier": session["codeVerifier"],
    }
    async with httpx.AsyncClient(**build_default_client_kwargs(timeout=30.0)) as client:
        res = await client.post(f"{oidc_base(session['region'])}/token", json=payload)
    if res.status_code != 200:
        raise RuntimeError(f"token exchange failed: {res.status_code} {res.text}")
    data = res.json()
    iam_sso_sessions.pop(session_id, None)
    return normalize_account({
        "accessToken": data.get("accessToken"),
        "refreshToken": data.get("refreshToken"),
        "clientId": session["clientId"],
        "clientSecret": session["clientSecret"],
        "region": session["region"],
        "startUrl": session["startUrl"],
        "expiresAt": now_ts() + int(data.get("expiresIn") or 3600),
        "authMethod": "idc",
        "provider": "IdC",
    })


async def refresh_token(account: dict) -> dict:
    region = account.get("region") or "us-east-1"
    refresh = account.get("refreshToken") or account.get("refresh_token")
    if not refresh:
        raise RuntimeError("missing refreshToken")
    if account.get("authMethod") == "social":
        url = SOCIAL_REFRESH_URL
        payload = {"refreshToken": refresh}
    else:
        if not account.get("clientId") or not account.get("clientSecret"):
            raise RuntimeError("OIDC refresh requires clientId and clientSecret")
        url = f"{oidc_base(region)}/token"
        payload = {
            "clientId": account.get("clientId"),
            "clientSecret": account.get("clientSecret"),
            "refreshToken": refresh,
            "grantType": "refresh_token",
        }
    async with httpx.AsyncClient(**build_default_client_kwargs(timeout=30.0)) as client:
        res = await client.post(url, json=payload)
    if res.status_code != 200:
        raise RuntimeError(f"refresh failed: {res.status_code} {res.text}")
    data = res.json()
    merged = {**account}
    merged["accessToken"] = data.get("accessToken") or merged.get("accessToken")
    merged["refreshToken"] = data.get("refreshToken") or merged.get("refreshToken")
    merged["expiresAt"] = now_ts() + int(data.get("expiresIn") or 3600)
    if data.get("profileArn"):
        merged["profileArn"] = data.get("profileArn")
    merged["lastRefresh"] = now_ts()
    merged["lastError"] = ""
    return normalize_account(merged)


def normalize_account(raw: dict) -> dict:
    raw = raw or {}
    data = raw.get("data")
    parsed = {}
    if isinstance(data, str) and data.strip().startswith("{"):
        try:
            parsed = json.loads(data)
        except Exception:
            parsed = {}
            
    # Mutate raw directly so generated IDs persist in memory and DB
    if not raw.get("id"):
        raw["id"] = str(uuid.uuid4())
    if not raw.get("machineId"):
        raw["machineId"] = parsed.get("machineId") or generate_machine_id()
    if not raw.get("email"):
        raw["email"] = parsed.get("email") or f"Account {now_ts()}"
    token_string = data if isinstance(data, str) else ""
    access = raw.get("accessToken") or raw.get("access_token") or parsed.get("accessToken") or parsed.get("access_token")
    refresh = raw.get("refreshToken") or raw.get("refresh_token") or parsed.get("refreshToken") or parsed.get("refresh_token")
    client_id = raw.get("clientId") or raw.get("client_id") or parsed.get("clientId") or parsed.get("client_id")
    client_secret = raw.get("clientSecret") or raw.get("client_secret") or parsed.get("clientSecret") or parsed.get("client_secret")
    if token_string.startswith("aorAAAA"):
        refresh = refresh or token_string
        auth_method = "social"
        provider = raw.get("providerName") or "BuilderId"
    elif token_string.startswith("eyJ"):
        access = access or token_string
        auth_method = raw.get("authMethod") or "idc"
        provider = raw.get("providerName") or raw.get("provider") or "Imported"
    else:
        auth_method = raw.get("authMethod") or parsed.get("authMethod") or ("social" if refresh and not client_id else "idc")
        provider = raw.get("providerName") or raw.get("provider") or parsed.get("provider") or "Imported"
    return {
        **raw,
        "id": raw.get("id") or str(uuid.uuid4()),
        "email": raw.get("email") or parsed.get("email") or f"Account {now_ts()}",
        "userId": raw.get("userId") or parsed.get("userId") or "",
        "nickname": raw.get("nickname") or parsed.get("nickname") or "",
        "accessToken": access or "",
        "refreshToken": refresh or "",
        "clientId": client_id or "",
        "clientSecret": client_secret or "",
        "authMethod": auth_method,
        "provider": "kiro",
        "identityProvider": provider,
        "region": raw.get("region") or parsed.get("region") or "us-east-1",
        "startUrl": raw.get("startUrl") or parsed.get("startUrl") or START_URL,
        "expiresAt": int(raw.get("expiresAt") or parsed.get("expiresAt") or 0),
        "machineId": raw.get("machineId") or parsed.get("machineId") or generate_machine_id(),
        "profileArn": raw.get("profileArn") or parsed.get("profileArn") or "",
        "proxyURL": raw.get("proxyURL") or parsed.get("proxyURL") or "",
        "proxyProviderId": raw.get("proxyProviderId") or parsed.get("proxyProviderId") or "",
        "currentProxyURL": raw.get("currentProxyURL") or parsed.get("currentProxyURL") or "",
        "weight": int(raw.get("weight") or parsed.get("weight") or 1),
        "enabled": raw.get("enabled", raw.get("status", "active") == "active"),
        "status": "active" if raw.get("enabled", True) else "disabled",
        "banStatus": raw.get("banStatus") or "ACTIVE",
        "banReason": raw.get("banReason") or "",
        "banTime": int(raw.get("banTime") or 0),
        "subscriptionType": raw.get("subscriptionType") or "",
        "subscriptionTitle": raw.get("subscriptionTitle") or "",
        "daysRemaining": int(raw.get("daysRemaining") or 0),
        "usageCurrent": float(raw.get("usageCurrent") or 0),
        "usageLimit": float(raw.get("usageLimit") or 0),
        "usagePercent": float(raw.get("usagePercent") or 0),
        "nextResetDate": raw.get("nextResetDate") or "",
        "lastRefresh": int(raw.get("lastRefresh") or 0),
        "requestCount": int(raw.get("requestCount") or 0),
        "errorCount": int(raw.get("errorCount") or 0),
        "lastUsed": int(raw.get("lastUsed") or 0),
        "totalTokens": int(raw.get("totalTokens") or 0),
        "totalCredits": float(raw.get("totalCredits") or 0),
        "lastError": raw.get("lastError") or "",
        "type": raw.get("type") or raw.get("authType") or "normalized",
        "data": raw.get("data") or access or refresh or "",
    }

async def import_from_sso_token(bearer_token: str, region: str = "us-east-1") -> dict:
    if not bearer_token:
        raise RuntimeError("missing SSO bearer token")
    region = region or "us-east-1"
    portal_base = "https://portal.sso.us-east-1.amazonaws.com"
    reg = await register_oidc_client(region, START_URL, client_name="Kiro API Proxy")
    client_id = reg["clientId"]
    client_secret = reg["clientSecret"]
    async with httpx.AsyncClient(**build_default_client_kwargs(timeout=30.0)) as client:
        auth_res = await client.post(f"{oidc_base(region)}/device_authorization", json={"clientId": client_id, "clientSecret": client_secret, "startUrl": START_URL})
        if auth_res.status_code != 200:
            raise RuntimeError(f"device authorization failed: {auth_res.status_code} {auth_res.text}")
        auth = auth_res.json()
        who = await client.get(f"{portal_base}/token/whoAmI", headers={"Authorization": f"Bearer {bearer_token}", "Accept": "application/json"})
        if who.status_code != 200:
            raise RuntimeError(f"bearer token verify failed: HTTP {who.status_code}")
        sess = await client.post(f"{portal_base}/session/device", headers={"Authorization": f"Bearer {bearer_token}", "Content-Type": "application/json"}, json={})
        if sess.status_code != 200:
            raise RuntimeError(f"device session failed: {sess.status_code} {sess.text}")
        device_session_token = sess.json().get("token")
        accept = await client.post(
            f"{oidc_base(region)}/device_authorization/accept_user_code",
            headers={"Content-Type": "application/json", "Referer": "https://view.awsapps.com/"},
            json={"userCode": auth.get("userCode"), "userSessionId": device_session_token},
        )
        if accept.status_code != 200:
            raise RuntimeError(f"accept user code failed: {accept.status_code} {accept.text}")
        device_context = (accept.json().get("deviceContext") or {})
        if device_context:
            approve = await client.post(
                f"{oidc_base(region)}/device_authorization/associate_token",
                headers={"Content-Type": "application/json", "Referer": "https://view.awsapps.com/"},
                json={"deviceContext": device_context, "userSessionId": device_session_token},
            )
            if approve.status_code != 200:
                raise RuntimeError(f"approve auth failed: {approve.status_code} {approve.text}")
        token_payload = {"clientId": client_id, "clientSecret": client_secret, "grantType": "urn:ietf:params:oauth:grant-type:device_code", "deviceCode": auth.get("deviceCode")}
        deadline = time.time() + 120
        interval = int(auth.get("interval") or 1)
        while time.time() < deadline:
            await asyncio.sleep(interval)
            token_res = await client.post(f"{oidc_base(region)}/token", json=token_payload)
            if token_res.status_code == 200:
                data = token_res.json()
                return normalize_account({
                    "accessToken": data.get("accessToken"),
                    "refreshToken": data.get("refreshToken"),
                    "clientId": client_id,
                    "clientSecret": client_secret,
                    "region": region,
                    "expiresAt": now_ts() + int(data.get("expiresIn") or 3600),
                    "authMethod": "idc",
                    "provider": "SSO Token",
                    "identityProvider": "SSO Token",
                })
            if token_res.status_code == 400 and token_res.json().get("error") in ("authorization_pending", "slow_down"):
                continue
            raise RuntimeError(f"poll token failed: {token_res.status_code} {token_res.text}")
    raise RuntimeError("authorization timeout")


def region_from_profile_arn(profile_arn: str) -> str:
    parts = (profile_arn or "").strip().split(":", 5)
    if len(parts) >= 6 and parts[0] == "arn" and parts[2] == "codewhisperer":
        return parts[3].strip()
    return ""


def kiro_region(account: dict, profile_arn: str = "") -> str:
    return region_from_profile_arn(profile_arn) or region_from_profile_arn(account.get("profileArn", "")) or account.get("region") or "us-east-1"


async def resolve_profile_arn(account: dict) -> str:
    account = normalize_account(account)
    if account.get("profileArn"):
        return account["profileArn"]
    token = account.get("accessToken") or account.get("data")
    if not token:
        refreshed = await refresh_token(account)
        token = refreshed.get("accessToken")
        account.update(refreshed)
    url = f"https://codewhisperer.us-east-1.amazonaws.com/ListAvailableProfiles"
    region = kiro_region(account)
    if region != "us-east-1":
        url = url.replace("codewhisperer.us-east-1.amazonaws.com", f"q.{region}.amazonaws.com")
    headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json",
        "Accept": "application/json",
        "User-Agent": "AWS-SDK-JS/3.0.0 kiro-ide/1.0.0",
        "x-amzn-kiro-agent-mode": "vibe",
        "x-amzn-codewhisperer-optout": "true",
    }
    last_error = None
    async with httpx.AsyncClient(**(await build_account_client_kwargs(account, timeout=30.0))) as client:
        for _ in range(3):
            res = await client.post(url, headers=headers, json={"maxResults": 10})
            if res.status_code == 200:
                profiles = res.json().get("profiles") or []
                for profile in profiles:
                    arn = (profile.get("arn") or "").strip()
                    if arn:
                        return arn
                raise RuntimeError("empty profile list")
            last_error = f"HTTP {res.status_code}: {res.text}"
            if res.status_code not in (429, 500, 502, 503, 504):
                break
            await asyncio.sleep(0.2)
    if account.get("refreshToken"):
        refreshed = await refresh_token(account)
        if refreshed.get("profileArn"):
            return refreshed["profileArn"]
    raise RuntimeError(last_error or "no available Kiro profile")


async def fetch_account_email(account: dict) -> tuple:
    """Returns (email, userId) tuple from getUsageLimits."""
    token = account.get("accessToken") or account.get("data")
    if not token:
        return "", ""
    region = account.get("region") or "us-east-1"
    target_url = "https://q.us-east-1.amazonaws.com/getUsageLimits?origin=AI_EDITOR&resourceType=AGENTIC_REQUEST&isEmailRequired=true"
    if region != "us-east-1":
        target_url = f"https://q.{region}.amazonaws.com/getUsageLimits?origin=AI_EDITOR&resourceType=AGENTIC_REQUEST&isEmailRequired=true"
    headers = {
        "Authorization": f"Bearer {token}",
        "Accept": "application/json",
        "User-Agent": "aws-sdk-js/1.0.18 KiroAPIProxy",
        "x-amz-user-agent": "aws-sdk-js/1.0.18 KiroAPIProxy",
    }
    try:
        async with httpx.AsyncClient(**(await build_account_client_kwargs(account, timeout=10.0))) as client:
            res = await client.get(target_url, headers=headers)
            if res.status_code == 200:
                user_info = res.json().get("userInfo") or {}
                return user_info.get("email") or "", user_info.get("userId") or ""
    except Exception as e:
        print(f"fetch_account_email failed: {e}")
    return "", ""


from fastapi import APIRouter, Request, HTTPException
from fastapi.responses import JSONResponse
from core.database import load_accounts, save_accounts

router = APIRouter()


async def _autofill_email(account: dict, custom_email: str = None) -> str:
    if custom_email and custom_email.strip():
        return custom_email.strip()
    real_email, real_user_id = await fetch_account_email(account)
    if real_user_id:
        account["userId"] = real_user_id
    if real_email:
        return real_email
    current = account.get("email") or ""
    if current and not current.startswith("Account ") and not current.startswith("Account"):
        return current
    return f"Account {len(load_accounts()) + 1}"


def _persist_account(account: dict):
    accounts = load_accounts()
    existing_index = next((i for i, item in enumerate(accounts) if item.get("id") == account.get("id")), None)
    if existing_index is None:
        accounts.append(account)
    else:
        accounts[existing_index] = account
    save_accounts(accounts)


@router.post("/auth/builder/start")
async def auth_builder_start(req: Request):
    try:
        data = await req.json()
        session = await start_builder_id_login((data.get("region") or "us-east-1").strip())
        return {"success": True, "session": session}
    except Exception as e:
        return JSONResponse(status_code=500, content={"success": False, "error": str(e)})


@router.post("/auth/builder/poll")
async def auth_builder_poll(req: Request):
    try:
        data = await req.json()
        result = await poll_builder_id_auth(data.get("sessionId") or data.get("id"))
        account = result.get("account")
        if account:
            account["email"] = await _autofill_email(account, data.get("email"))
            _persist_account(account)
        return {"success": True, **result}
    except Exception as e:
        return JSONResponse(status_code=500, content={"success": False, "error": str(e)})


@router.post("/auth/iam-sso/start")
async def auth_iam_sso_start(req: Request):
    try:
        data = await req.json()
        start_url = (data.get("startUrl") or "").strip()
        if not start_url:
            raise HTTPException(status_code=400, detail="startUrl is required")
        result = await start_iam_sso_login(start_url, (data.get("region") or "us-east-1").strip())
        return {"success": True, **result}
    except HTTPException as he:
        raise he
    except Exception as e:
        return JSONResponse(status_code=500, content={"success": False, "error": str(e)})


@router.post("/auth/iam-sso/complete")
async def auth_iam_sso_complete(req: Request):
    try:
        data = await req.json()
        account = await complete_iam_sso_login(data.get("sessionId"), data.get("callbackUrl") or "")
        account["email"] = await _autofill_email(account, data.get("email"))
        _persist_account(account)
        return {"success": True, "account": account}
    except Exception as e:
        return JSONResponse(status_code=500, content={"success": False, "error": str(e)})


@router.post("/auth/sso-token/import")
async def auth_sso_token_import(req: Request):
    try:
        data = await req.json()
        token = (data.get("bearerToken") or data.get("token") or "").strip()
        if not token:
            raise HTTPException(status_code=400, detail="bearerToken is required")
        account = await import_from_sso_token(token, (data.get("region") or "us-east-1").strip())
        account["email"] = await _autofill_email(account, data.get("email"))
        _persist_account(account)
        return {"success": True, "account": account}
    except HTTPException as he:
        raise he
    except Exception as e:
        return JSONResponse(status_code=500, content={"success": False, "error": str(e)})
