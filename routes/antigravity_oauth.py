import asyncio
import base64
import html as _html_mod
import json as _json
import logging
import os
import secrets
import time
import uuid
from dataclasses import dataclass
from typing import Optional
from urllib.parse import parse_qs, urlencode, urlparse

import httpx
from fastapi import APIRouter, Query, Request
from fastapi.responses import JSONResponse

from core.database import load_accounts, save_accounts
from core.env import get_required_bool_env

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/antigravity/oauth")

# Google OAuth constants for Cloud Code
OAUTH_CLIENT_ID = os.getenv("ANTIGRAVITY_OAUTH_CLIENT_ID")
OAUTH_CLIENT_SECRET = os.getenv("ANTIGRAVITY_OAUTH_CLIENT_SECRET")
if not OAUTH_CLIENT_ID or not OAUTH_CLIENT_SECRET:
    raise RuntimeError("Missing ANTIGRAVITY_OAUTH_CLIENT_ID or ANTIGRAVITY_OAUTH_CLIENT_SECRET")
CALLBACK_PORT = 51121
CALLBACK_URL = f"http://localhost:{CALLBACK_PORT}/oauth-callback"
AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
TOKEN_URL = "https://oauth2.googleapis.com/token"

SCOPES = [
    "https://www.googleapis.com/auth/cloud-platform",
    "https://www.googleapis.com/auth/userinfo.email",
    "https://www.googleapis.com/auth/userinfo.profile",
    "https://www.googleapis.com/auth/cclog",
    "https://www.googleapis.com/auth/experimentsandconfigs",
]

DEFAULT_USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) VSCode/1.96.0 Chrome/128.0.6613.186 Electron/32.2.6 Safari/537.36 CloudCodeAssist/2.1.0"

def _build_authorization_url(state: str) -> str:
    params = {
        "response_type": "code",
        "client_id": OAUTH_CLIENT_ID,
        "redirect_uri": CALLBACK_URL,
        "scope": " ".join(SCOPES),
        "access_type": "offline",
        "prompt": "consent",
        "state": state,
    }
    return f"{AUTH_URL}?{urlencode(params)}"

@dataclass
class OAuthFlow:
    flow_id: str
    status: str = "pending"
    state_token: Optional[str] = None
    authorization_url: Optional[str] = None
    expires_at: float = 0.0
    error_message: Optional[str] = None

class _FlowStore:
    def __init__(self):
        self._lock = asyncio.Lock()
        self._flows: dict[str, OAuthFlow] = {}
        self._state_index: dict[str, str] = {}
        self._callback_server: Optional[_CallbackServer] = None

    async def add(self, flow: OAuthFlow) -> None:
        async with self._lock:
            self._flows[flow.flow_id] = flow
            if flow.state_token:
                self._state_index[flow.state_token] = flow.flow_id

    async def get(self, flow_id: str) -> Optional[OAuthFlow]:
        async with self._lock:
            return self._flows.get(flow_id)

    async def get_by_state(self, state: str) -> Optional[OAuthFlow]:
        async with self._lock:
            fid = self._state_index.get(state)
            return self._flows.get(fid) if fid else None

    async def update_status(self, flow_id: str, status: str, error: Optional[str] = None) -> None:
        async with self._lock:
            flow = self._flows.get(flow_id)
            if flow:
                flow.status = status
                flow.error_message = error

    async def get_flow_status(self, flow_id: str) -> dict:
        async with self._lock:
            flow = self._flows.get(flow_id)
            if not flow:
                return {"status": "pending", "error_message": None}
            return {"status": flow.status, "error_message": flow.error_message}

_store = _FlowStore()

class _CallbackServer:
    def __init__(self):
        self._server = None

    async def start(self):
        self._server = await asyncio.start_server(
            self._handle, "127.0.0.1", CALLBACK_PORT
        )

    async def stop(self):
        if self._server:
            self._server.close()
            try:
                await self._server.wait_closed()
            except Exception:
                pass

    async def _handle(self, reader: asyncio.StreamReader, writer: asyncio.StreamWriter):
        try:
            data = await asyncio.wait_for(reader.read(4096), timeout=5)
            request_line = data.split(b"\r\n")[0].decode(errors="replace")
            parts = request_line.split(" ")
            path = parts[1] if len(parts) >= 2 else "/"
            parsed = urlparse(path)
            params = parse_qs(parsed.query)

            code = params.get("code", [None])[0]
            state = params.get("state", [None])[0]
            error = params.get("error", [None])[0]

            flow = await _store.get_by_state(state) if state else None

            if error or not code or not flow:
                msg = error or "invalid_callback"
                if flow:
                    await _store.update_status(flow.flow_id, "error", f"OAuth error: {msg}")
                html_body = _html_error(msg)
            else:
                try:
                    await _exchange_code(flow, code)
                    html_body = _html_success()
                except Exception as exc:
                    logger.error("Callback exchange failed: %s", exc)
                    await _store.update_status(flow.flow_id, "error", str(exc))
                    html_body = _html_error(str(exc))

            encoded = html_body.encode()
            response = (
                f"HTTP/1.1 200 OK\r\n"
                f"Content-Type: text/html; charset=utf-8\r\n"
                f"Content-Length: {len(encoded)}\r\n"
                f"Connection: close\r\n\r\n"
            ).encode() + encoded
            writer.write(response)
            await writer.drain()
        except Exception:
            pass
        finally:
            writer.close()

async def _exchange_code(flow: OAuthFlow, code: str) -> None:
    payload = {
        "grant_type": "authorization_code",
        "client_id": OAUTH_CLIENT_ID,
        "client_secret": OAUTH_CLIENT_SECRET,
        "code": code,
        "redirect_uri": CALLBACK_URL,
    }
    async with httpx.AsyncClient(timeout=30, verify=get_required_bool_env("SSL_VERIFY")) as client:
        resp = await client.post(
            TOKEN_URL,
            data=payload,
            headers={"Content-Type": "application/x-www-form-urlencoded"},
        )
        if resp.status_code != 200:
            raise Exception(f"Token exchange failed ({resp.status_code}): {resp.text[:300]}")
        data = resp.json()

    await _save_antigravity_account(
        access_token=data.get("access_token", ""),
        refresh_token=data.get("refresh_token", ""),
        expires_in=data.get("expires_in", 3600),
    )
    await _store.update_status(flow.flow_id, "success")

async def _save_antigravity_account(access_token: str, refresh_token: str, expires_in: int) -> dict:
    email = "antigravity-user@gmail.com"
    project_id = None
    
    async with httpx.AsyncClient(timeout=15, verify=get_required_bool_env("SSL_VERIFY")) as client:
        # Fetch user info
        userinfo_resp = await client.get(
            "https://www.googleapis.com/oauth2/v1/userinfo?alt=json",
            headers={"Authorization": f"Bearer {access_token}"}
        )
        if userinfo_resp.status_code == 200:
            email = userinfo_resp.json().get("email") or email

        # Fetch project ID & tier ID
        tier_id = None
        try:
            project_resp = await client.post(
                "https://cloudcode-pa.googleapis.com/v1internal:loadCodeAssist",
                headers={
                    "Authorization": f"Bearer {access_token}",
                    "Content-Type": "application/json",
                    "User-Agent": DEFAULT_USER_AGENT
                },
                json={"metadata": {"ideType": "ANTIGRAVITY"}}
            )
            if project_resp.status_code == 200:
                project_id = project_resp.json().get("cloudaicompanionProject")
                tier_id = project_resp.json().get("currentTier", {}).get("id")
        except Exception as e:
            logger.warning(f"Failed to fetch Antigravity projectId: {e}")

    accounts = load_accounts()
    existing = next(
        (a for a in accounts if a.get("provider") == "antigravity" and a.get("email") == email),
        None,
    )
    now_iso = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    expires_at = int(time.time()) + expires_in

    if existing:
        existing.update({
            "accessToken": access_token,
            "refreshToken": refresh_token or existing.get("refreshToken"),
            "projectId": project_id or existing.get("projectId"),
            "tierId": tier_id or existing.get("tierId"),
            "lastRefresh": now_iso,
            "expiresAt": expires_at,
            "status": "active",
            "enabled": True,
        })
        account = existing
    else:
        account = {
            "id": str(uuid.uuid4()),
            "provider": "antigravity",
            "email": email,
            "type": "browser",
            "accessToken": access_token,
            "refreshToken": refresh_token,
            "projectId": project_id,
            "tierId": tier_id,
            "addedAt": now_iso,
            "lastRefresh": now_iso,
            "expiresAt": expires_at,
            "status": "active",
            "enabled": True,
            "groups": ["default"]
        }
        accounts.append(account)

    save_accounts(accounts)
    return account

def _html_success() -> str:
    return """<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>Thành công</title>
<style>body{font-family:system-ui,sans-serif;display:flex;justify-content:center;align-items:center;min-height:100vh;margin:0;background:#f9fafb;}
.card{text-align:center;padding:48px 40px;border-radius:16px;background:white;box-shadow:0 4px 24px rgba(0,0,0,0.08);max-width:400px;}
h2{color:#16a34a;font-size:1.5rem;margin-bottom:8px;}p{color:#6b7280;font-size:.95rem;}</style></head>
<body><div class="card"><h2>✓ Đăng nhập thành công!</h2><p>Tài khoản Antigravity đã được thêm vào Pool.<br>Bạn có thể đóng tab này.</p></div></body></html>"""

def _html_error(msg: str) -> str:
    safe = _html_mod.escape(msg)
    return f"""<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>Lỗi</title>
<style>body{{font-family:system-ui,sans-serif;display:flex;justify-content:center;align-items:center;min-height:100vh;margin:0;background:#f9fafb;}}
.card{{text-align:center;padding:48px 40px;border-radius:16px;background:white;box-shadow:0 4px 24px rgba(0,0,0,0.08);max-width:400px;}}
h2{{color:#dc2626;font-size:1.5rem;margin-bottom:8px;}}p{{color:#6b7280;font-size:.95rem;}}</style></head>
<body><div class="card"><h2>✗ Đăng nhập thất bại</h2><p>{safe}</p></div></body></html>"""

@router.post("/start")
async def start_oauth():
    flow_id = secrets.token_urlsafe(12)
    state_token = secrets.token_urlsafe(16)
    authorization_url = _build_authorization_url(state_token)

    flow = OAuthFlow(
        flow_id=flow_id,
        state_token=state_token,
        authorization_url=authorization_url,
        expires_at=time.time() + 15 * 60,
    )
    await _store.add(flow)

    if _store._callback_server is None:
        _store._callback_server = _CallbackServer()
        await _store._callback_server.start()

    return {
        "flow_id": flow_id,
        "authorization_url": authorization_url,
        "expires_in_seconds": 900
    }

@router.post("/manual-callback")
async def manual_callback(req: Request):
    try:
        data = await req.json()
        callback_url = (data.get("callback_url") or data.get("url") or "").strip()
        if not callback_url:
            return JSONResponse(status_code=400, content={"status": "error", "error_message": "Thiếu callback URL"})

        parsed = urlparse(callback_url)
        params = parse_qs(parsed.query)
        code = params.get("code", [None])[0]
        state = params.get("state", [None])[0]
        error = params.get("error", [None])[0]

        if error:
            return JSONResponse(status_code=400, content={"status": "error", "error_message": f"OAuth error: {error}"})
        if not code or not state:
            return JSONResponse(status_code=400, content={"status": "error", "error_message": "Callback URL thiếu code hoặc state"})

        flow = await _store.get_by_state(state)
        if not flow:
            return JSONResponse(status_code=404, content={"status": "error", "error_message": "Không tìm thấy phiên đăng nhập hoặc phiên đã hết hạn"})

        await _exchange_code(flow, code)
        if _store._callback_server:
            await _store._callback_server.stop()
            _store._callback_server = None
        return {"status": "success"}
    except Exception as exc:
        logger.error("Manual Antigravity callback failed: %s", exc)
        return JSONResponse(status_code=500, content={"status": "error", "error_message": str(exc)})

@router.get("/status")
async def get_oauth_status(flowId: str = Query(..., alias="flowId")):
    status_data = await _store.get_flow_status(flowId)
    # Stop callback server if finished
    if status_data.get("status") in ("success", "error"):
        if _store._callback_server:
            await _store._callback_server.stop()
            _store._callback_server = None
    return status_data
