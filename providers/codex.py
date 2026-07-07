"""
Codex Provider - proxy requests và check credit cho OpenAI Codex accounts.
Token refresh tự động khi access_token hết hạn.
"""
from __future__ import annotations

import base64
import datetime
import json
import logging
import time
from typing import Any

import httpx
from fastapi.responses import JSONResponse, StreamingResponse

from providers.base import BaseProvider
from core.proxy_manager import build_account_client_kwargs

logger = logging.getLogger(__name__)

CODEX_CLIENT_ID = "app_EMoamEEZ73f0CkXaXp7hrann"
CODEX_TOKEN_URL = "https://auth.openai.com/oauth/token"
CODEX_API_BASE = "https://api.openai.com"
CODEX_CHATGPT_BASE = "https://chatgpt.com"


def _decode_jwt_payload(token: str) -> dict:
    try:
        parts = token.split(".")
        if len(parts) < 2:
            return {}
        payload = parts[1]
        padded = payload + "=" * (-len(payload) % 4)
        return json.loads(base64.b64decode(padded))
    except Exception:
        return {}


def _token_needs_refresh(account: dict) -> bool:
    access_token = account.get("accessToken", "")
    if not access_token:
        return True
    refresh_token = account.get("refreshToken", "")
    if not refresh_token:
        return False
    claims = _decode_jwt_payload(access_token)
    exp = claims.get("exp", 0)
    return exp <= 0 or exp - time.time() < 300


def _clean_optional(value: Any) -> Any:
    if value in (None, "", [], {}):
        return None
    return value


def _normalize_epoch_seconds(value: Any) -> int | None:
    if value in (None, ""):
        return None
    try:
        numeric = int(float(value))
    except Exception:
        return None
    if numeric > 10_000_000_000:
        numeric //= 1000
    return numeric


def _remaining_percent(window: dict | None) -> float | None:
    if not isinstance(window, dict):
        return None
    used = window.get("used_percent")
    if used is None:
        used = window.get("usedPercent")
    if used is None:
        return None
    try:
        remaining = 100 - float(used)
    except Exception:
        return None
    return max(0.0, min(100.0, remaining))


def _window_reset(window: dict | None) -> int | None:
    if not isinstance(window, dict):
        return None
    return _normalize_epoch_seconds(window.get("reset_at", window.get("resetAt")))


def _usage_headers(access_token: str, account_id: str | None) -> dict[str, str]:
    headers = {
        "Authorization": f"Bearer {access_token}",
        "Accept": "application/json",
        "Origin": CODEX_CHATGPT_BASE,
        "Referer": f"{CODEX_CHATGPT_BASE}/",
        "User-Agent": "Mozilla/5.0",
    }
    if account_id and not str(account_id).startswith(("email_", "local_")):
        headers["chatgpt-account-id"] = str(account_id)
    return headers


def _candidate_account_ids(account: dict, me: dict, token_claims: dict) -> list[str | None]:
    candidates: list[str | None] = [
        account.get("chatgptAccountId"),
        account.get("workspaceId"),
        me.get("chatgpt_account_id"),
        me.get("chatgptAccountId"),
        me.get("default_workspace_id"),
        me.get("workspace_id"),
        me.get("workspaceId"),
        me.get("account_id"),
        me.get("id"),
        token_claims.get("chatgpt_account_id"),
        token_claims.get("workspace_id"),
        token_claims.get("workspaceId"),
        token_claims.get("sub"),
        None,
    ]
    seen: set[str | None] = set()
    ordered: list[str | None] = []
    for value in candidates:
        cleaned = _clean_optional(value)
        if cleaned in seen:
            continue
        seen.add(cleaned)
        ordered.append(cleaned)
    return ordered


def _plan_from_me(me: dict, token_claims: dict, usage_payload: dict | None = None) -> str:
    usage = usage_payload or {}
    plan_raw = (
        usage.get("plan_type")
        or me.get("plan", {}).get("title")
        or me.get("plan", {}).get("name")
        or me.get("subscription", {}).get("title")
        or me.get("subscription", {}).get("name")
        or token_claims.get("plan_type")
        or token_claims.get("https://api.openai.com/auth", {}).get("plan_type")
        or token_claims.get("https://api.openai.com/auth", {}).get("chatgpt_plan_type")
    )
    if isinstance(plan_raw, str) and plan_raw.strip():
        # Title case to make 'plus' -> 'Plus', 'team' -> 'Team'
        return plan_raw.strip().title()
    return "ChatGPT"


def _extract_usage_summary(payload: dict) -> dict:
    rate_limit = payload.get("rate_limit") or {}
    credits = payload.get("credits") or {}
    additional = payload.get("additional_rate_limits") or []
    reset_credits = payload.get("rate_limit_reset_credits") or {}

    primary = rate_limit.get("primary_window") or {}
    secondary = rate_limit.get("secondary_window") or {}

    balance = credits.get("balance")
    try:
        total_value = float(balance) if balance not in (None, "") else -1.0
    except Exception:
        total_value = -1.0

    additional_rows = []
    for row in additional:
        if not isinstance(row, dict):
            continue
        limit_name = row.get("limit_name") or row.get("limitName")
        metered_feature = row.get("metered_feature") or row.get("meteredFeature")
        quota_key = metered_feature or limit_name
        rate = row.get("rate_limit") or row.get("rateLimit") or {}
        additional_rows.append({
            "quotaKey": quota_key,
            "limitName": limit_name or quota_key,
            "displayLabel": limit_name or quota_key,
            "primaryWindow": {
                "usedPercent": rate.get("primary_window", {}).get("used_percent"),
                "resetAt": _window_reset(rate.get("primary_window")),
            } if rate.get("primary_window") else None,
            "secondaryWindow": {
                "usedPercent": rate.get("secondary_window", {}).get("used_percent"),
                "resetAt": _window_reset(rate.get("secondary_window")),
            } if rate.get("secondary_window") else None,
        })

    return {
        "used": 0,
        "total": total_value,
        "primaryRemainingPercent": _remaining_percent(primary),
        "secondaryRemainingPercent": _remaining_percent(secondary),
        "monthlyRemainingPercent": None,
        "resetAtPrimary": _window_reset(primary),
        "resetAtSecondary": _window_reset(secondary),
        "resetAtMonthly": None,
        "creditsUnlimited": credits.get("unlimited"),
        "resetCreditsAvailable": reset_credits.get("available_count"),
        "workspaceId": payload.get("workspace_id") or payload.get("workspaceId"),
        "workspaceLabel": payload.get("workspace_label") or payload.get("workspaceLabel"),
        "seatType": payload.get("seat_type") or payload.get("seatType"),
        "additionalQuotas": additional_rows,
    }


def _persist_account_updates(account: dict, **updates: Any) -> None:
    from core.database import load_accounts, save_accounts

    cleaned = {key: value for key, value in updates.items() if value is not None}
    if not cleaned:
        return
    accounts = load_accounts()
    changed = False
    for item in accounts:
        if item.get("id") != account.get("id"):
            continue
        for key, value in cleaned.items():
            if item.get(key) != value:
                item[key] = value
                changed = True
            account[key] = value
        if changed:
            item["lastRefresh"] = datetime.datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%SZ")
            account["lastRefresh"] = item["lastRefresh"]
        break
    if changed:
        save_accounts(accounts)


class CodexProvider(BaseProvider):

    @staticmethod
    async def get_valid_access_token(account: dict) -> str:
        if not _token_needs_refresh(account):
            return account.get("accessToken", "")

        refresh_token = account.get("refreshToken", "")
        if not refresh_token:
            return account.get("accessToken", "")

        try:
            async with httpx.AsyncClient(**(await build_account_client_kwargs(account, timeout=30))) as client:
                resp = await client.post(
                    CODEX_TOKEN_URL,
                    json={
                        "grant_type": "refresh_token",
                        "client_id": CODEX_CLIENT_ID,
                        "refresh_token": refresh_token,
                    },
                )
                if resp.status_code != 200:
                    logger.warning("Codex token refresh failed %s: %s", account.get("email"), resp.text[:100])
                    return account.get("accessToken", "")
                data = resp.json()

            new_access = data.get("access_token", "")
            new_refresh = data.get("refresh_token", refresh_token)
            new_id = data.get("id_token", account.get("idToken", ""))

            _persist_account_updates(
                account,
                accessToken=new_access,
                refreshToken=new_refresh,
                idToken=new_id,
            )
            return new_access
        except Exception as exc:
            logger.error("Codex refresh exception: %s", exc)
            return account.get("accessToken", "")

    @staticmethod
    async def _fetch_me(client: httpx.AsyncClient, access_token: str) -> dict:
        resp = await client.get(
            f"{CODEX_API_BASE}/v1/me",
            headers={"Authorization": f"Bearer {access_token}"},
        )
        if resp.status_code == 401:
            raise ValueError("Token expired / invalid")
        if resp.status_code != 200:
            raise ValueError(f"API error {resp.status_code}")
        return resp.json()

    @staticmethod
    async def _fetch_usage_payload(client: httpx.AsyncClient, access_token: str, account_id: str | None) -> tuple[dict | None, str | None]:
        resp = await client.get(
            f"{CODEX_CHATGPT_BASE}/backend-api/wham/usage",
            headers=_usage_headers(access_token, account_id),
        )
        if resp.status_code == 404:
            return None, None
        if resp.status_code == 401:
            raise ValueError("Token expired / invalid")
        if resp.status_code == 200:
            data = resp.json()
            return data if isinstance(data, dict) else None, None
        text = resp.text[:300]
        logger.warning("Codex usage fetch failed status=%s account_id=%s body=%s", resp.status_code, account_id, text)
        return None, None

    @staticmethod
    async def check_credit(account: dict) -> dict:
        try:
            access_token = await CodexProvider.get_valid_access_token(account)
            if not access_token:
                return {"success": False, "error": "No access token"}

            token_claims = _decode_jwt_payload(account.get("idToken") or access_token)

            client_kwargs = await build_account_client_kwargs(account, timeout=20)
            client_kwargs["follow_redirects"] = True
            async with httpx.AsyncClient(**client_kwargs) as client:
                me = await CodexProvider._fetch_me(client, access_token)
                email = me.get("email") or token_claims.get("email") or account.get("email")

                usage_payload = None
                matched_account_id = None
                for candidate in _candidate_account_ids(account, me, token_claims):
                    payload, _ = await CodexProvider._fetch_usage_payload(client, access_token, candidate)
                    if payload:
                        usage_payload = payload
                        matched_account_id = candidate
                        break

                plan = _plan_from_me(me, token_claims, usage_payload)

            checked_at = datetime.datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%SZ")
            result = {
                "success": True,
                "plan": plan,
                "email": email,
                "used": 0,
                "total": -1,
                "checkedAt": checked_at,
            }
            if usage_payload:
                result.update(_extract_usage_summary(usage_payload))

            account_updates = {
                "email": email,
                "chatgptAccountId": matched_account_id or account.get("chatgptAccountId"),
                "workspaceId": (usage_payload or {}).get("workspace_id") or (usage_payload or {}).get("workspaceId") or account.get("workspaceId"),
                "workspaceLabel": (usage_payload or {}).get("workspace_label") or (usage_payload or {}).get("workspaceLabel") or account.get("workspaceLabel"),
                "seatType": (usage_payload or {}).get("seat_type") or (usage_payload or {}).get("seatType") or account.get("seatType") or "codex",
                "plan": plan,
                "codexCredit": result,
                "codexCreditCheckedAt": checked_at,
            }
            _persist_account_updates(account, **account_updates)
            return result
        except Exception as exc:
            logger.error("Codex check_credit error: %s", exc)
            return {"success": False, "error": str(exc)}

    @staticmethod
    async def consume_reset_credit(account: dict) -> dict:
        import uuid
        try:
            access_token = await CodexProvider.get_valid_access_token(account)
            if not access_token:
                return {"success": False, "error": "No access token"}

            redeem_id = str(uuid.uuid4())
            payload = {"redeem_request_id": redeem_id}
            
            client_kwargs = await build_account_client_kwargs(account, timeout=20)
            client_kwargs["follow_redirects"] = True
            async with httpx.AsyncClient(**client_kwargs) as client:
                resp = await client.post(
                    f"{CODEX_CHATGPT_BASE}/backend-api/wham/rate-limit-reset-credits/consume",
                    headers=_usage_headers(access_token, account.get("chatgptAccountId")),
                    json=payload
                )
                if resp.status_code == 200:
                    return {"success": True, "data": resp.json()}
                return {"success": False, "error": f"API error {resp.status_code}: {resp.text[:200]}"}
        except Exception as exc:
            logger.error("Codex consume_reset_credit error: %s", exc)
            return {"success": False, "error": str(exc)}

    @staticmethod
    async def generate_response(account: dict, path: str, body: dict, req_headers: dict, api_key_id: str = None):
        try:
            access_token = await CodexProvider.get_valid_access_token(account)
            if not access_token:
                return JSONResponse(status_code=401, content={"error": "No valid access token for Codex account"})

            normalized_path = path.strip("/")
            if normalized_path in ("chat/completions", "v1/chat/completions", "messages", "v1/messages"):
                target_url = "https://chatgpt.com/backend-api/codex/responses"
                client_wants_stream = bool(body.get("stream", False))
                input_messages = []
                for msg in body.get("messages", []):
                    if not isinstance(msg, dict):
                        continue
                    content = msg.get("content", "")
                    if isinstance(content, list):
                        parts = []
                        for item in content:
                            if isinstance(item, dict):
                                if isinstance(item.get("text"), str):
                                    parts.append(item["text"])
                                elif isinstance(item.get("content"), str):
                                    parts.append(item["content"])
                            elif isinstance(item, str):
                                parts.append(item)
                        content = "\n".join(part for part in parts if part)
                    input_messages.append({"role": msg.get("role", "user"), "content": content})

                model = body.get("model")
                if not model:
                    return JSONResponse(status_code=400, content={"error": "Missing model"})

                # Codex backend requires stream=true. Proxy may still return JSON if client asked non-stream.
                codex_body = {
                    "model": model,
                    "input": input_messages,
                    "stream": True,
                    "store": body.get("store", False)
                }
                if isinstance(body.get("tools"), list) and body["tools"]:
                    codex_body["tools"] = []
                    for tool in body["tools"]:
                        if not isinstance(tool, dict):
                            continue
                        name = tool.get("name") or tool.get("function", {}).get("name")
                        if not name:
                            continue
                        codex_body["tools"].append({
                            "type": "function",
                            "name": name,
                            "description": tool.get("description") or tool.get("function", {}).get("description") or "",
                            "parameters": tool.get("input_schema") or tool.get("parameters") or tool.get("function", {}).get("parameters") or {"type": "object", "properties": {}},
                        })
                if body.get("tool_choice"):
                    codex_body["tool_choice"] = body.get("tool_choice")
                is_stream = client_wants_stream
                body_to_send = codex_body
            else:
                target_url = f"{CODEX_API_BASE}{path}"
                is_stream = body.get("stream", False)
                body_to_send = body

            forward_headers = {
                "Authorization": f"Bearer {access_token}",
                "Content-Type": "application/json",
            }
            if "backend-api/codex/responses" in target_url:
                forward_headers["originator"] = "codex_cli_rs"
                forward_headers["User-Agent"] = "codex_cli_rs/0.136.0"
            else:
                for h in ("openai-beta", "openai-organization", "user-agent"):
                    if h in req_headers:
                        forward_headers[h] = req_headers[h]
            if account.get("chatgptAccountId"):
                forward_headers["chatgpt-account-id"] = account.get("chatgptAccountId")

            if is_stream:
                async def stream_gen():
                    async with httpx.AsyncClient(**(await build_account_client_kwargs(account, timeout=120))) as client:
                        async with client.stream("POST", target_url, json=body_to_send, headers=forward_headers) as r:
                            if r.status_code >= 400:
                                error_text = await r.aread()
                                yield f"event: error\ndata: {json.dumps({'type': 'error', 'error': error_text.decode('utf-8', errors='ignore')[:1000]}, ensure_ascii=False)}\n\n".encode("utf-8")
                                return

                            if normalized_path in ("messages", "v1/messages"):
                                message_id = f"msg_codex_{int(time.time() * 1000)}"
                                yield f"event: message_start\ndata: {json.dumps({'type': 'message_start', 'message': {'id': message_id, 'type': 'message', 'role': 'assistant', 'model': body_to_send.get('model'), 'content': [], 'stop_reason': None, 'stop_sequence': None, 'usage': {'input_tokens': 0, 'output_tokens': 0}}}, ensure_ascii=False)}\n\n".encode("utf-8")
                                yield b"event: content_block_start\ndata: {\"type\":\"content_block_start\",\"index\":0,\"content_block\":{\"type\":\"text\",\"text\":\"\"}}\n\n"
                                output_tokens = 0
                                text_open = True
                                tool_index = 1
                                async for chunk in r.aiter_text():
                                    for line in chunk.splitlines():
                                        if not line.startswith("data:"):
                                            continue
                                        raw = line[5:].strip()
                                        if not raw or raw == "[DONE]":
                                            continue
                                        try:
                                            evt = json.loads(raw)
                                        except Exception:
                                            continue
                                        usage = evt.get("usage") or {}
                                        output_tokens = usage.get("output_tokens") or usage.get("completion_tokens") or output_tokens
                                        event_type = evt.get("type")
                                        delta = evt.get("delta") if event_type in ("response.output_text.delta", "response.refusal.delta") else None
                                        if not isinstance(delta, str):
                                            delta = evt.get("text") if isinstance(evt.get("text"), str) else None
                                        if isinstance(delta, str) and delta:
                                            text_payload = {"type": "content_block_delta", "index": 0, "delta": {"type": "text_delta", "text": delta}}
                                            yield f"event: content_block_delta\ndata: {json.dumps(text_payload, ensure_ascii=False)}\n\n".encode("utf-8")
                                            continue

                                        item = evt.get("item") if isinstance(evt.get("item"), dict) else None
                                        if event_type == "response.output_item.done" and item and item.get("type") == "function_call":
                                            if text_open:
                                                yield b"event: content_block_stop\ndata: {\"type\":\"content_block_stop\",\"index\":0}\n\n"
                                                text_open = False
                                            arguments = item.get("arguments") or item.get("input") or "{}"
                                            if not isinstance(arguments, str):
                                                arguments = json.dumps(arguments, ensure_ascii=False)
                                            tool_id = item.get("call_id") or item.get("id") or f"toolu_codex_{tool_index}"
                                            tool_name = item.get("name") or "function_call"
                                            # Anthropic format: content_block_start with empty input, then input_json_delta, then stop
                                            cbs_payload = {"type": "content_block_start", "index": tool_index, "content_block": {"type": "tool_use", "id": tool_id, "name": tool_name, "input": {}}}
                                            yield f"event: content_block_start\ndata: {json.dumps(cbs_payload, ensure_ascii=False)}\n\n".encode("utf-8")
                                            if arguments and arguments != "{}":
                                                delta_payload = {"type": "content_block_delta", "index": tool_index, "delta": {"type": "input_json_delta", "partial_json": arguments}}
                                                yield f"event: content_block_delta\ndata: {json.dumps(delta_payload, ensure_ascii=False)}\n\n".encode("utf-8")
                                            yield f"event: content_block_stop\ndata: {json.dumps({'type': 'content_block_stop', 'index': tool_index}, ensure_ascii=False)}\n\n".encode("utf-8")
                                            tool_index += 1
                                if text_open:
                                    yield b"event: content_block_stop\ndata: {\"type\":\"content_block_stop\",\"index\":0}\n\n"
                                stop_reason = "tool_use" if tool_index > 1 else "end_turn"
                                yield f"event: message_delta\ndata: {json.dumps({'type': 'message_delta', 'delta': {'stop_reason': stop_reason, 'stop_sequence': None}, 'usage': {'output_tokens': output_tokens}}, ensure_ascii=False)}\n\n".encode("utf-8")
                                yield b"event: message_stop\ndata: {\"type\":\"message_stop\"}\n\n"
                                return

                            async for chunk in r.aiter_raw():
                                yield chunk
                return stream_gen()
            else:
                async with httpx.AsyncClient(**(await build_account_client_kwargs(account, timeout=120))) as client:
                    async with client.stream("POST", target_url, json=body_to_send, headers=forward_headers) as r:
                        raw_chunks = []
                        text_parts = []
                        usage = {}
                        async for chunk in r.aiter_text():
                            raw_chunks.append(chunk)
                            for line in chunk.splitlines():
                                if not line.startswith("data:"):
                                    continue
                                raw = line[5:].strip()
                                if not raw or raw == "[DONE]":
                                    continue
                                try:
                                    evt = json.loads(raw)
                                except Exception:
                                    continue
                                usage = evt.get("usage") or usage
                                delta = evt.get("delta") or evt.get("text") or evt.get("output_text")
                                if isinstance(delta, str):
                                    text_parts.append(delta)
                                for item in evt.get("output", []) if isinstance(evt.get("output"), list) else []:
                                    for content in item.get("content", []) if isinstance(item, dict) else []:
                                        if isinstance(content, dict) and isinstance(content.get("text"), str):
                                            text_parts.append(content["text"])

                        if r.status_code >= 400:
                            raw_text = "".join(raw_chunks).strip()
                            return JSONResponse(status_code=r.status_code, content={"error": raw_text or f"HTTP {r.status_code}"})

                        output_text = "".join(text_parts).strip()
                        if normalized_path in ("messages", "v1/messages"):
                            return JSONResponse(content={
                                "id": "codex-nonstream",
                                "type": "message",
                                "role": "assistant",
                                "model": body_to_send.get("model"),
                                "content": [{"type": "text", "text": output_text}],
                                "usage": usage,
                            })
                        return JSONResponse(content={
                            "id": "codex-nonstream",
                            "object": "chat.completion",
                            "model": body_to_send.get("model"),
                            "choices": [{"index": 0, "message": {"role": "assistant", "content": output_text}, "finish_reason": "stop"}],
                            "usage": usage,
                        })
        except Exception as e:
            return JSONResponse(status_code=500, content={"error": str(e)})

    @staticmethod
    async def test_connectivity(account: dict, target_model_id: str) -> dict:
        access_token = await CodexProvider.get_valid_access_token(account)
        if not access_token:
            raise RuntimeError("No valid access token for Codex account")

        target_url = "https://chatgpt.com/backend-api/codex/responses"
        headers = {
            "Authorization": f"Bearer {access_token}",
            "Content-Type": "application/json",
            "originator": "codex_cli_rs",
            "User-Agent": "codex_cli_rs/0.136.0",
        }
        if account.get("chatgptAccountId"):
            headers["chatgpt-account-id"] = account.get("chatgptAccountId")

        test_body = {
            "model": target_model_id,
            "input": [{"role": "user", "content": "Reply with OK"}],
            "stream": True,
            "store": False,
        }
        async with httpx.AsyncClient(**(await build_account_client_kwargs(account, timeout=15.0))) as client:
            resp = await client.post(target_url, json=test_body, headers=headers)

        if resp.status_code == 200:
            return {"success": True, "message": "Kết nối Codex thành công!"}
        if resp.status_code == 400:
            return {"success": True, "message": f"Auth Codex OK (400 Bad Request): {resp.text}"}
        if resp.status_code == 429:
            raise RuntimeError(f"Hết Quota (429): {resp.text}")
        if resp.status_code in (401, 403):
            raise PermissionError(f"Unauthorized {resp.status_code}: {resp.text}")
        raise RuntimeError(f"HTTP {resp.status_code}: {resp.text}")

    @staticmethod
    async def fetch_available_models(account: dict) -> list:
        try:
            access_token = await CodexProvider.get_valid_access_token(account)
            if not access_token:
                raise RuntimeError("No valid access token for Codex account")

            # Tự động lấy client_version mới nhất, nếu lỗi thì fallback về 0.124.0
            client_version = "0.124.0"
            try:
                async with httpx.AsyncClient(timeout=5.0) as fetcher:
                    gh_res = await fetcher.get("https://api.github.com/repos/openai/codex/releases/latest", headers={"Accept": "application/vnd.github+json"})
                    if gh_res.status_code == 200 and gh_res.json().get("name"):
                        client_version = gh_res.json().get("name")
                    else:
                        npm_res = await fetcher.get("https://registry.npmjs.org/@openai/codex/latest")
                        if npm_res.status_code == 200 and npm_res.json().get("version"):
                            client_version = npm_res.json().get("version")
            except Exception:
                pass

            url = f"https://chatgpt.com/backend-api/codex/models?client_version={client_version}"
            
            headers = {
                "Authorization": f"Bearer {access_token}",
                "Accept": "application/json",
            }
            if account.get("chatgptAccountId"):
                headers["chatgpt-account-id"] = account.get("chatgptAccountId")

            async with httpx.AsyncClient(**(await build_account_client_kwargs(account, timeout=15.0))) as client:
                res = await client.get(url, headers=headers)
                if res.status_code != 200:
                    raise RuntimeError(f"Codex API fetch models failed: HTTP {res.status_code} {res.text[:200]}")
                data = res.json()
                models_raw = data.get("models")
                if not isinstance(models_raw, list):
                    raise RuntimeError("Invalid models response from Codex")
                
                result = []
                for m in models_raw:
                    if not isinstance(m, dict): continue
                    slug = m.get("slug")
                    if not slug: continue
                    result.append({
                        "id": slug,
                        "targetModelId": slug,
                        "displayName": m.get("display_name") or slug,
                        "active": True,
                        "source": "auto"
                    })
                return result
        except Exception as exc:
            import logging
            logging.error("Codex fetch_available_models error: %s", exc)
            raise
