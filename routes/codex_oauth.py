"""
Codex OAuth flow routes - học theo codex-lb oauth service
Browser flow: PKCE + callback server tại localhost:1455
"""
from __future__ import annotations

import asyncio
import base64
import hashlib
import html as _html_mod
import json as _json
import logging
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

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/codex/oauth")

# ── OAuth constants (OpenAI Codex CLI app) ────────────────────────────────────
CODEX_CLIENT_ID = "app_EMoamEEZ73f0CkXaXp7hrann"
CODEX_AUTH_BASE  = "https://auth.openai.com"
CODEX_AUTH_URL   = f"{CODEX_AUTH_BASE}/oauth/authorize"          # browser flow
CODEX_TOKEN_URL  = f"{CODEX_AUTH_BASE}/oauth/token"              # browser token exchange
CODEX_SCOPE      = "openid profile email offline_access"
CODEX_ORIGINATOR = "codex_chatgpt_desktop"
CALLBACK_PORT    = 1455
CALLBACK_URL     = f"http://localhost:{CALLBACK_PORT}/auth/callback"



# ── PKCE helpers ──────────────────────────────────────────────────────────────
def _generate_pkce() -> tuple[str, str]:
    code_verifier = secrets.token_urlsafe(64)
    digest = hashlib.sha256(code_verifier.encode()).digest()
    code_challenge = base64.urlsafe_b64encode(digest).rstrip(b"=").decode()
    return code_verifier, code_challenge


def _build_authorization_url(state: str, code_challenge: str) -> str:
    params = {
        "response_type": "code",
        "client_id": CODEX_CLIENT_ID,
        "redirect_uri": CALLBACK_URL,
        "scope": CODEX_SCOPE,
        "code_challenge": code_challenge,
        "code_challenge_method": "S256",
        "state": state,
        "id_token_add_organizations": "true",
        "codex_cli_simplified_flow": "true",
        "originator": CODEX_ORIGINATOR,
    }
    return f"{CODEX_AUTH_URL}?{urlencode(params)}"



# ── In-memory OAuth state store ───────────────────────────────────────────────
@dataclass
class OAuthFlow:
    flow_id: str
    status: str = "pending"
    method: str = "browser"
    state_token: Optional[str] = None
    code_verifier: Optional[str] = None
    authorization_url: Optional[str] = None
    interval_seconds: int = 5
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

    async def get_latest_status(self) -> dict:
        async with self._lock:
            if not self._flows:
                return {"status": "idle", "error_message": None}
            latest = max(self._flows.values(), key=lambda f: f.expires_at)
            return {"status": latest.status, "error_message": latest.error_message}


_store = _FlowStore()


# ── Callback HTTP server (pure asyncio, no aiohttp needed) ────────────────────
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


# ── Token exchange & persistence ──────────────────────────────────────────────
async def _exchange_code(flow: OAuthFlow, code: str) -> None:
    from urllib.parse import quote
    payload = {
        "grant_type": "authorization_code",
        "client_id": CODEX_CLIENT_ID,
        "code": code,
        "code_verifier": flow.code_verifier,
        "redirect_uri": CALLBACK_URL,
    }
    encoded = urlencode(payload, quote_via=quote)
    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.post(
            CODEX_TOKEN_URL,
            content=encoded,
            headers={"Content-Type": "application/x-www-form-urlencoded"},
        )
        if resp.status_code != 200:
            raise Exception(f"Token exchange failed ({resp.status_code}): {resp.text[:300]}")
        data = resp.json()

    await _save_codex_account(
        access_token=data.get("access_token", ""),
        refresh_token=data.get("refresh_token", ""),
        id_token=data.get("id_token", ""),
    )
    await _store.update_status(flow.flow_id, "success")



async def _save_codex_account(access_token: str, refresh_token: str, id_token: str) -> dict:
    email = "codex-user@openai.com"
    chatgpt_account_id = None
    workspace_id = None
    workspace_label = None
    seat_type = "codex"
    try:
        payload_part = id_token.split(".")[1]
        padded = payload_part + "=" * (4 - len(payload_part) % 4)
        claims = _json.loads(base64.b64decode(padded))
        email = claims.get("email") or claims.get("sub") or email
        chatgpt_account_id = claims.get("chatgpt_account_id") or claims.get("sub")
        workspace_id = claims.get("workspace_id") or claims.get("workspaceId")
        workspace_label = claims.get("workspace_label") or claims.get("workspaceLabel")
        seat_type = claims.get("plan_type") or claims.get("seat_type") or claims.get("seatType") or seat_type
    except Exception:
        pass

    accounts = load_accounts()
    existing = next(
        (a for a in accounts if a.get("provider") == "codex" and a.get("email") == email),
        None,
    )
    now_iso = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    if existing:
        existing.update({
            "accessToken": access_token,
            "refreshToken": refresh_token,
            "idToken": id_token,
            "chatgptAccountId": chatgpt_account_id or existing.get("chatgptAccountId"),
            "workspaceId": workspace_id or existing.get("workspaceId"),
            "workspaceLabel": workspace_label or existing.get("workspaceLabel"),
            "seatType": seat_type or existing.get("seatType") or "codex",
            "lastRefresh": now_iso,
            "status": "active",
            "enabled": True,
        })
        account = existing
    else:
        account = {
            "id": str(uuid.uuid4()),
            "provider": "codex",
            "email": email,
            "type": "browser",
            "accessToken": access_token,
            "refreshToken": refresh_token,
            "idToken": id_token,
            "chatgptAccountId": chatgpt_account_id,
            "workspaceId": workspace_id,
            "workspaceLabel": workspace_label,
            "seatType": seat_type,
            "addedAt": now_iso,
            "lastRefresh": now_iso,
            "status": "active",
            "enabled": True,
        }
        accounts.append(account)

    save_accounts(accounts)
    return account


# ── HTML response templates ────────────────────────────────────────────────────
def _html_success() -> str:
    return """<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>Thành công</title>
<style>body{font-family:system-ui,sans-serif;display:flex;justify-content:center;align-items:center;min-height:100vh;margin:0;background:#f9fafb;}
.card{text-align:center;padding:48px 40px;border-radius:16px;background:white;box-shadow:0 4px 24px rgba(0,0,0,0.08);max-width:400px;}
h2{color:#16a34a;font-size:1.5rem;margin-bottom:8px;}p{color:#6b7280;font-size:.95rem;}</style></head>
<body><div class="card"><h2>✓ Đăng nhập thành công!</h2><p>Tài khoản Codex đã được thêm vào Pool.<br>Bạn có thể đóng tab này.</p></div></body></html>"""


def _html_error(msg: str) -> str:
    safe = _html_mod.escape(msg)
    return f"""<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>Lỗi</title>
<style>body{{font-family:system-ui,sans-serif;display:flex;justify-content:center;align-items:center;min-height:100vh;margin:0;background:#f9fafb;}}
.card{{text-align:center;padding:48px 40px;border-radius:16px;background:white;box-shadow:0 4px 24px rgba(0,0,0,0.08);max-width:400px;}}
h2{{color:#dc2626;font-size:1.5rem;margin-bottom:8px;}}p{{color:#6b7280;font-size:.95rem;}}</style></head>
<body><div class="card"><h2>✗ Đăng nhập thất bại</h2><p>{safe}</p></div></body></html>"""


# ── API endpoints ─────────────────────────────────────────────────────────────
@router.post("/start")
async def start_oauth():
    # Browser PKCE flow
    flow_id = secrets.token_urlsafe(12)
    code_verifier, code_challenge = _generate_pkce()
    state_token = secrets.token_urlsafe(16)
    authorization_url = _build_authorization_url(state_token, code_challenge)

    flow = OAuthFlow(
        flow_id=flow_id,
        method="browser",
        state_token=state_token,
        code_verifier=code_verifier,
        authorization_url=authorization_url,
        expires_at=time.time() + 15 * 60,
    )
    await _store.add(flow)

    # Start callback listener nếu chưa có
    if _store._callback_server is None:
        srv = _CallbackServer()
        try:
            await srv.start()
            _store._callback_server = srv
            logger.info("Codex OAuth callback server started on port %d", CALLBACK_PORT)
        except OSError:
            logger.warning("Codex OAuth callback port %d busy — using manual-callback mode", CALLBACK_PORT)

    return {
        "flow_id": flow_id,
        "method": "browser",
        "authorization_url": authorization_url,
        "callback_url": CALLBACK_URL,
    }


@router.get("/status")
async def oauth_status(flow_id: Optional[str] = Query(default=None, alias="flowId")):
    if flow_id:
        return await _store.get_flow_status(flow_id)
    return await _store.get_latest_status()


@router.post("/complete")
async def complete_oauth(req: Request):
    body = {}
    try:
        body = await req.json()
    except Exception:
        pass
    flow_id = body.get("flow_id")
    if flow_id:
        return await _store.get_flow_status(flow_id)
    return await _store.get_latest_status()


@router.post("/manual-callback")
async def manual_callback(req: Request):
    body = await req.json()
    callback_url = body.get("callback_url", "")
    flow_id = body.get("flow_id")

    parsed = urlparse(callback_url)
    params = parse_qs(parsed.query)
    code = params.get("code", [None])[0]
    state = params.get("state", [None])[0]
    error = params.get("error", [None])[0]

    flow = await _store.get_by_state(state) if state else None
    if flow_id and not flow:
        flow = await _store.get(flow_id)

    if error:
        msg = f"OAuth error: {error}"
        if flow:
            await _store.update_status(flow.flow_id, "error", msg)
        return JSONResponse(status_code=400, content={"status": "error", "error_message": msg})

    if not code or not flow:
        msg = "Invalid callback URL or state mismatch."
        return JSONResponse(status_code=400, content={"status": "error", "error_message": msg})

    try:
        await _exchange_code(flow, code)
        return {"status": "success"}
    except Exception as exc:
        return JSONResponse(status_code=500, content={"status": "error", "error_message": str(exc)})
