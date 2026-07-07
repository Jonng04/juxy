from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import JSONResponse

from core.database import load_proxy_providers, save_proxy_providers
from core.proxy_manager import (
    normalize_proxy_provider,
    test_proxy_provider,
    test_proxy_url,
)

router = APIRouter(prefix="/api/proxy-providers", tags=["proxy-providers"])


def _persist(provider: dict):
    proxy_providers = load_proxy_providers()
    normalized = normalize_proxy_provider(provider)
    existing_index = next((i for i, item in enumerate(proxy_providers) if item.get("id") == normalized.get("id")), None)
    if existing_index is None:
        proxy_providers.append(normalized)
    else:
        proxy_providers[existing_index] = normalized
    save_proxy_providers(proxy_providers)
    return normalized


def _next_proxy_name(existing_items: list[dict]) -> str:
    used = {str(item.get("name") or "").strip().lower() for item in existing_items}
    index = 1
    while True:
        candidate = f"Proxy {index}"
        if candidate.lower() not in used:
            return candidate
        index += 1


@router.get("")
async def list_proxy_providers():
    proxy_providers = load_proxy_providers()
    items = [normalize_proxy_provider(item) for item in proxy_providers]
    return {"success": True, "items": items}


@router.post("")
async def create_proxy_provider(req: Request):
    try:
        payload = await req.json()
        raw_urls = payload.get("proxyURLs") or payload.get("proxies")
        if isinstance(raw_urls, str):
            proxy_urls = [line.strip() for line in raw_urls.replace(",", "\n").splitlines() if line.strip()]
        elif isinstance(raw_urls, list):
            proxy_urls = [str(item).strip() for item in raw_urls if str(item).strip()]
        else:
            raw_single = str(payload.get("proxyURL") or "")
            proxy_urls = [line.strip() for line in raw_single.replace(",", "\n").splitlines() if line.strip()]

        if not proxy_urls or not any(proxy_urls):
            raise HTTPException(status_code=400, detail="proxyURL is required")

        existing_items = load_proxy_providers()
        created = []
        base_name = str(payload.get("name") or "").strip()
        for index, proxy_url in enumerate(proxy_urls, start=1):
            item_name = base_name if base_name and len(proxy_urls) == 1 else _next_proxy_name(existing_items + created)
            provider = normalize_proxy_provider({
                **payload,
                "name": item_name,
                "proxyURL": proxy_url,
            })
            if not provider.get("proxyURL"):
                continue
            created.append(_persist(provider))

        if not created:
            raise HTTPException(status_code=400, detail="No valid proxyURL")
        return {"success": True, "item": created[0], "items": created}
    except HTTPException as exc:
        raise exc
    except Exception as exc:
        return JSONResponse(status_code=500, content={"success": False, "error": str(exc)})


@router.put("/{provider_id}")
async def update_proxy_provider(provider_id: str, req: Request):
    try:
        payload = await req.json()
        proxy_providers = load_proxy_providers()
        existing = next((item for item in proxy_providers if item.get("id") == provider_id), None)
        if not existing:
            raise HTTPException(status_code=404, detail="Proxy provider not found")
        provider = normalize_proxy_provider({**existing, **payload, "id": provider_id})
        if not provider.get("proxyURL"):
            raise HTTPException(status_code=400, detail="proxyURL is required")
        provider = _persist(provider)
        return {"success": True, "item": provider}
    except HTTPException as exc:
        raise exc
    except Exception as exc:
        return JSONResponse(status_code=500, content={"success": False, "error": str(exc)})


@router.delete("/{provider_id}")
async def delete_proxy_provider(provider_id: str):
    proxy_providers = load_proxy_providers()
    before = len(proxy_providers)
    proxy_providers[:] = [item for item in proxy_providers if item.get("id") != provider_id]
    if len(proxy_providers) == before:
        raise HTTPException(status_code=404, detail="Proxy provider not found")
    save_proxy_providers(proxy_providers)
    return {"success": True}


@router.post("/{provider_id}/test")
async def test_proxy_provider_endpoint(provider_id: str):
    proxy_providers = load_proxy_providers()
    provider = next((item for item in proxy_providers if item.get("id") == provider_id), None)
    if not provider:
        raise HTTPException(status_code=404, detail="Proxy provider not found")
    try:
        updated = await test_proxy_provider(provider)
        return {"success": updated.get("lastTestSuccess", False), "item": updated, "error": updated.get("lastError") or ""}
    except Exception as exc:
        return JSONResponse(status_code=500, content={"success": False, "error": str(exc)})


@router.post("/test")
async def test_proxy_url_endpoint(req: Request):
    try:
        payload = await req.json()
        result = await test_proxy_url(payload.get("proxyURL") or payload.get("url") or "")
        return result
    except Exception as exc:
        return JSONResponse(status_code=500, content={"success": False, "error": str(exc)})


@router.post("/{provider_id}/rotate")
async def rotate_proxy_provider_now(provider_id: str):
    return await test_proxy_provider_endpoint(provider_id)


@router.post("/{provider_id}/refresh")
async def refresh_proxy_provider(provider_id: str):
    return await test_proxy_provider_endpoint(provider_id)


@router.post("/sync")
async def sync_proxy_provider_rotation():
    return {"success": True, "rotated": 0}
