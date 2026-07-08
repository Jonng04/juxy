import secrets
import datetime
import uuid

from fastapi import APIRouter, Request, HTTPException

from core.database import load_api_keys, save_api_keys

router = APIRouter()


@router.get("/api/keys")
async def get_api_keys():
    api_keys = load_api_keys()
    return {"success": True, "api_keys": api_keys}


@router.post("/api/keys")
async def create_api_key(request: Request):
    try:
        data = await request.json()
    except Exception:
        data = {}
    new_key = {
        "id": str(uuid.uuid4()),
        "token": f"sk-{secrets.token_hex(16)}",
        "name": data.get("name") or f"Key-{secrets.token_hex(3).upper()}",
        "createdAt": datetime.datetime.now().isoformat(),
        "active": data.get("active", True),
        "limitRequests": data.get("limitRequests"),
        "limitTokens": data.get("limitTokens"),
        "rateLimitRPM": data.get("rateLimitRPM"),
        "usedRequests": 0,
        "usedTokens": 0,
        "expiresAt": data.get("expiresAt"),
        "routingGroup": data.get("routingGroup") or "default",
        "dailyTokenLimit": data.get("dailyTokenLimit"),
        "allowedModels": data.get("allowedModels") or [],
    }
    api_keys = load_api_keys()
    api_keys.append(new_key)
    save_api_keys(api_keys)
    return {"success": True, "api_key": new_key}


@router.put("/api/keys/{key_id}")
async def update_api_key(key_id: str, request: Request):
    data = await request.json()
    api_keys = load_api_keys()
    key_obj = next((k for k in api_keys if k["id"] == key_id), None)
    if not key_obj:
        raise HTTPException(status_code=404, detail="API Key not found")
    if "name" in data:
        key_obj["name"] = data["name"] or f"Key-{secrets.token_hex(3).upper()}"
    if "active" in data:
        key_obj["active"] = bool(data["active"])
    if "limitRequests" in data:
        key_obj["limitRequests"] = data["limitRequests"]
    if "limitTokens" in data:
        key_obj["limitTokens"] = data["limitTokens"]
    if "rateLimitRPM" in data:
        key_obj["rateLimitRPM"] = data["rateLimitRPM"]
    if "expiresAt" in data:
        key_obj["expiresAt"] = data["expiresAt"]
    if "routingGroup" in data:
        key_obj["routingGroup"] = data["routingGroup"] or "default"
    if "dailyTokenLimit" in data:
        key_obj["dailyTokenLimit"] = data["dailyTokenLimit"]
    if "allowedModels" in data:
        key_obj["allowedModels"] = data["allowedModels"] or []
    save_api_keys(api_keys)
    return {"success": True, "api_key": key_obj}


@router.delete("/api/keys/{key_id}")
async def delete_api_key(key_id: str):
    api_keys = load_api_keys()
    for i, k in enumerate(api_keys):
        if k["id"] == key_id:
            api_keys.pop(i)
            break
    save_api_keys(api_keys)
    return {"success": True}
