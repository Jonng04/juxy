import json
import struct
import time
import uuid
import hashlib
import httpx
from fastapi.responses import StreamingResponse
from core.database import load_accounts, save_accounts
from core.proxy_manager import build_default_client_kwargs, build_account_client_kwargs
from providers.base import BaseProvider
from routes.kiro_oauth import normalize_account, refresh_token, resolve_profile_arn
import asyncio
import threading
import datetime
from core.models_db import models, custom_models
from providers.translator import extract_text_content, anthropic_messages_to_kiro_state, convert_claude_tools, stable_conversation_id, thinking_enabled
from core.database import update_account_usage, update_api_key_usage

_refresh_locks = {}
_refresh_dict_lock = threading.Lock()

def get_refresh_lock(account_id: str):
    with _refresh_dict_lock:
        if account_id not in _refresh_locks:
            _refresh_locks[account_id] = asyncio.Lock()
        return _refresh_locks[account_id]

def _update_and_save_account(account: dict):
    accounts = load_accounts()
    idx = next((i for i, a in enumerate(accounts) if a.get("id") == account.get("id")), None)
    if idx is not None:
        accounts[idx] = account
    else:
        accounts.append(account)
    save_accounts(accounts)

class KiroProvider(BaseProvider):
    @staticmethod
    async def get_valid_access_token(account: dict) -> str:
        def needs_refresh(acc):
            normalized = normalize_account(acc)
            raw_expires = normalized.get("expiresAt") or 0
            try:
                expires_at = int(raw_expires)
            except ValueError:
                try:
                    if isinstance(raw_expires, str) and raw_expires.endswith('Z'):
                        # Parse ISO 8601 string like '2026-07-02T07:05:59Z'
                        dt = datetime.datetime.strptime(raw_expires.replace('Z', '+0000'), "%Y-%m-%dT%H:%M:%S%z")
                        expires_at = int(dt.timestamp())
                    else:
                        expires_at = 0
                except Exception:
                    expires_at = 0
            has_refresh = bool(normalized.get("refreshToken"))
            return has_refresh and (not normalized.get("accessToken") or expires_at <= 0 or expires_at - int(datetime.datetime.now().timestamp()) < 300)

        if not needs_refresh(account):
            return account.get("accessToken") or account.get("data") or ""
            
        account_id = account.get("id")
        if not account_id:
            return account.get("accessToken") or account.get("data") or ""

        lock = get_refresh_lock(account_id)
        async with lock:
            # Double check to prevent race condition
            if not needs_refresh(account):
                return account.get("accessToken") or account.get("data") or ""
                
            try:
                normalized = normalize_account(account)
                refreshed = await refresh_token(normalized)
                account.update(refreshed)
                _update_and_save_account(account)
                return refreshed.get("accessToken") or refreshed.get("data")
            except Exception as e:
                account["lastError"] = str(e)
                print(f"Kiro token refresh failed: {e}")

        return account.get("accessToken") or account.get("data") or ""

    @staticmethod
    async def check_credit(account: dict) -> dict:
        try:
            token = await KiroProvider.get_valid_access_token(account)
            target_url = "https://codewhisperer.us-east-1.amazonaws.com/"
            
            headers = {
                "Authorization": f"Bearer {token}",
                "Content-Type": "application/x-amz-json-1.0",
                "x-amz-target": "AmazonCodeWhispererService.GetUsageLimits",
                "Accept": "application/json",
                "x-amz-user-agent": "aws-sdk-js/1.0.0 KiroIDE",
                "user-agent": "aws-sdk-js/1.0.0 KiroIDE"
            }
            
            payload = {
                "origin": "AI_EDITOR",
                "resourceType": "AGENTIC_REQUEST"
            }
            
            is_jwt = token.startswith("eyJ")
            
            if account.get("type") == "api_key" or not is_jwt:
                headers["tokentype"] = "API_KEY"
                if not is_jwt:
                    headers["TokenType"] = "EXTERNAL_IDP"
            else:
                payload["profileArn"] = account.get("profileArn", "")

            async with httpx.AsyncClient(**(await build_account_client_kwargs(account, timeout=10.0))) as client:
                res = await client.post(target_url, headers=headers, json=payload)
                if res.status_code == 403:
                    try:
                        err_data = res.json()
                        err_msg = err_data.get("message", "")
                        if "bearer token" in err_msg.lower() or "token is invalid" in err_msg.lower() or "credential" in err_msg.lower():
                            account["enabled"] = False
                            account["banStatus"] = "BANNED"
                            account["banReason"] = "Authentication failed - token invalid or expired"
                            account["lastError"] = err_msg or "Token hết hạn / Invalid"
                            _update_and_save_account(account)
                            return {"success": False, "error": "Token hết hạn / Invalid"}
                    except Exception:
                        pass
                    return {
                        "success": True,
                        "plan": "Kiro Token (Ẩn Credit)",
                        "used": "?",
                        "total": "?"
                    }
                if res.status_code != 200:
                    return {"success": False, "error": f"API Error: {res.status_code} {res.text}"}
                    
                data = res.json()
                usage_list = data.get("usageBreakdownList", [])
                plan = data.get("subscriptionInfo", {}).get("subscriptionTitle", "Unknown Plan")
                
                used = 0
                total = 0
                for breakdown in usage_list:
                    if breakdown.get("resourceType") == "AGENTIC_REQUEST":
                        used = breakdown.get("currentUsageWithPrecision", 0)
                        total = breakdown.get("usageLimitWithPrecision", 0)
                        break
                
                if total == 0 and usage_list:
                    used = usage_list[0].get("currentUsageWithPrecision", 0)
                    total = usage_list[0].get("usageLimitWithPrecision", 0)
                        
                account["usageCurrent"] = used
                account["usageLimit"] = total
                account["usagePercent"] = (used / total) if total else 0
                account["subscriptionTitle"] = plan
                account["lastRefresh"] = int(time.time())
                account["banStatus"] = "ACTIVE"
                account["lastError"] = ""
                try:
                    _update_and_save_account(account)
                except Exception:
                    pass
                return {
                    "success": True,
                    "plan": plan,
                    "used": used,
                    "total": total
                }
        except Exception as e:
            return {"success": False, "error": str(e)}

    @staticmethod
    async def fetch_available_models(account: dict) -> list:
        token_val = await KiroProvider.get_valid_access_token(account)
        if not token_val:
            raise RuntimeError("Không lấy được access token")

        profile_arn = account.get("profileArn")
        if not profile_arn:
            try:
                profile_arn = await resolve_profile_arn(account)
                account["profileArn"] = profile_arn
                _update_and_save_account(account)
            except Exception:
                profile_arn = ""

        machine_id = hashlib.sha256(str(token_val).encode()).hexdigest()
        kiro_ua = f"aws-sdk-js/1.0.0 ua/2.1 os/windows#10.0.26200 lang/js md/nodejs#22.21.1 api/codewhispererruntime#1.0.0 m/N,E KiroIDE-0.10.32-{machine_id}"
        amz_ua = f"aws-sdk-js/1.0.0 KiroIDE-0.10.32-{machine_id}"

        headers = {
            "Authorization": f"Bearer {token_val}",
            "User-Agent": kiro_ua,
            "x-amz-user-agent": amz_ua,
            "x-amzn-kiro-agent-mode": "vibe",
            "x-amzn-codewhisperer-optout": "true",
            "Accept": "application/json",
        }
        is_jwt = token_val.startswith("eyJ")
        if account.get("type") == "api_key" or not is_jwt:
            headers["tokentype"] = "API_KEY"
            if not is_jwt:
                headers["TokenType"] = "EXTERNAL_IDP"

        region = account.get("region") or "us-east-1"
        url = f"https://codewhisperer.us-east-1.amazonaws.com/ListAvailableModels?origin=AI_EDITOR&profileArn={profile_arn}"
        if region != "us-east-1":
            url = f"https://q.{region}.amazonaws.com/ListAvailableModels?origin=AI_EDITOR&profileArn={profile_arn}"

        async with httpx.AsyncClient(**(await build_account_client_kwargs(account, timeout=15.0))) as client:
            res = await client.get(url, headers=headers)
            if res.status_code != 200:
                raise RuntimeError(f"AWS API ListAvailableModels failed: HTTP {res.status_code}")
            return res.json().get("models") or []

    @staticmethod
    async def test_connectivity(account: dict, target_model_id: str) -> dict:
        live_models = await KiroProvider.fetch_available_models(account)
        live_models = [item for item in live_models if isinstance(item, dict)]
        live_model_ids = {
            item.get("modelId") or item.get("id") or item.get("targetModelId")
            for item in live_models
            if item.get("modelId") or item.get("id") or item.get("targetModelId")
        }
        if not live_model_ids:
            raise RuntimeError("API Kiro không trả danh sách model khả dụng cho account này.")

        target_candidates = {target_model_id}
        if target_model_id.endswith("-thinking"):
            target_candidates.add(target_model_id[:-9])

        matched_id = next((model_id for model_id in target_candidates if model_id in live_model_ids), None)
        if not matched_id:
            raise RuntimeError(
                f"Model '{target_model_id}' không có trong danh sách model Kiro lấy từ API. "
                f"Model hợp lệ: {', '.join(sorted(live_model_ids)[:12])}"
            )

        return {"success": True, "status": "ok", "message": f"Model Kiro khả dụng qua API: {matched_id}."}

    @staticmethod
    async def set_overage_status(account: dict, enabled: bool) -> str:
        token_val = await KiroProvider.get_valid_access_token(account)
        if not token_val:
            raise RuntimeError("Không lấy được access token")
        profile_arn = account.get("profileArn")
        if not profile_arn:
            try:
                profile_arn = await resolve_profile_arn(account)
                account["profileArn"] = profile_arn
            except Exception:
                profile_arn = ""

        machine_id = hashlib.sha256(str(token_val).encode()).hexdigest()
        kiro_ua = f"aws-sdk-js/1.0.0 ua/2.1 os/windows#10.0.26200 lang/js md/nodejs#22.21.1 api/codewhispererruntime#1.0.0 m/N,E KiroIDE-0.10.32-{machine_id}"
        amz_ua = f"aws-sdk-js/1.0.0 KiroIDE-0.10.32-{machine_id}"

        headers = {
            "Authorization": f"Bearer {token_val}",
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": kiro_ua,
            "x-amz-user-agent": amz_ua,
            "x-amzn-kiro-agent-mode": "vibe",
            "x-amzn-codewhisperer-optout": "true",
        }

        status = "ENABLED" if enabled else "DISABLED"
        payload = {"overageConfiguration": {"overageStatus": status}, "profileArn": profile_arn}
        region = account.get("region") or "us-east-1"
        url = "https://codewhisperer.us-east-1.amazonaws.com/setUserPreference"
        if region != "us-east-1":
            url = f"https://q.{region}.amazonaws.com/setUserPreference"

        async with httpx.AsyncClient(**(await build_account_client_kwargs(account, timeout=15.0))) as client:
            res = await client.post(url, headers=headers, json=payload)
            if res.status_code != 200:
                raise RuntimeError(f"AWS API setUserPreference failed: HTTP {res.status_code} {res.text}")
            account["overageStatus"] = status
            _update_and_save_account(account)
            return status

    @staticmethod
    async def generate_response(account: dict, path: str, body: dict, req_headers: dict, api_key_id: str = None):
        headers = {
            "Accept": "application/vnd.amazon.eventstream",
            "Content-Type": "application/json",
            "X-Amz-Target": "AmazonCodeWhispererStreamingService.GenerateAssistantResponse",
            "User-Agent": "AWS-SDK-JS/3.0.0 kiro-ide/1.0.0",
            "Amz-Sdk-Request": "attempt=1; max=3",
            "Amz-Sdk-Invocation-Id": str(uuid.uuid4()),
            "x-amzn-kiro-agent-mode": "vibe",
            "x-amzn-codewhisperer-optout": "true",
        }

        token = await KiroProvider.get_valid_access_token(account)
        headers["Authorization"] = f"Bearer {token}"

        target_url = "https://runtime.us-east-1.kiro.dev/generateAssistantResponse"

        model = body.get("model")
        if not model:
            return JSONResponse(status_code=400, content={"error": "Missing model"})
        model_cfg = next((m for m in [*models, *custom_models] if m.get("id") == model), None)
        kiro_model = model_cfg.get("targetModelId") if model_cfg else model

        messages = body.get("messages", []) or []
        system = body.get("system", "")
        final_content, history, current_tool_results, _ = anthropic_messages_to_kiro_state(messages, kiro_model)
        kiro_tools, tool_name_map = convert_claude_tools(body.get("tools") or [])
        system_text = extract_text_content(system)
        conversation_id = stable_conversation_id(kiro_model, system_text, messages)
        enable_thinking = thinking_enabled(body, model)

        if system_text:
            history = [
                {"userInputMessage": {"content": system_text, "modelId": kiro_model, "origin": "AI_EDITOR"}},
                {"assistantResponseMessage": {"content": "I will follow these instructions."}},
                *history,
            ]
        if not final_content:
            final_content = "Hello"

        max_tokens = body.get("max_tokens") or body.get("maxTokens") or 16384
        try:
            max_tokens = int(max_tokens)
        except (TypeError, ValueError):
            max_tokens = 16384
        max_tokens = min(max(max_tokens, 16384), 32768)

        try:
            old_arn = account.get("profileArn")
            profile_arn = await resolve_profile_arn(account)
            if profile_arn and profile_arn != old_arn:
                account["profileArn"] = profile_arn
                save_accounts(accounts)
        except Exception as exc:
            account["lastError"] = str(exc)
            profile_arn = account.get("profileArn") or ""

        current_user_input = {
            "content": final_content,
            "modelId": kiro_model,
            "origin": "AI_EDITOR",
        }
        if kiro_tools or current_tool_results:
            current_user_input["userInputMessageContext"] = {
                "tools": kiro_tools,
                "toolResults": current_tool_results,
            }

        payload = {
            "conversationState": {
                "chatTriggerType": "MANUAL",
                "agentTaskType": "vibe",
                "agentContinuationId": str(uuid.uuid4()),
                "conversationId": conversation_id,
                "currentMessage": {
                    "userInputMessage": current_user_input
                },
                "history": history[-20:],
            },
            "inferenceConfig": {"maxTokens": max_tokens},
            "profileArn": profile_arn,
            "toolNameMap": tool_name_map,
        }
        if enable_thinking:
            payload["thinkingMode"] = {"type": "enabled", "budgetTokens": body.get("thinking", {}).get("budget_tokens", 2048) if isinstance(body.get("thinking"), dict) else 2048}

        def sse(event_type: str, payload_data: dict) -> str:
            return f"event: {event_type}\ndata: {json.dumps(payload_data, ensure_ascii=False)}\n\n"

        def extract_event_type(headers_bytes: bytes) -> str:
            offset = 0
            while offset < len(headers_bytes):
                if offset >= len(headers_bytes):
                    break
                name_len = headers_bytes[offset]
                offset += 1
                if offset + name_len > len(headers_bytes):
                    break
                name = headers_bytes[offset: offset + name_len].decode("utf-8", errors="ignore")
                offset += name_len
                if offset >= len(headers_bytes):
                    break
                value_type = headers_bytes[offset]
                offset += 1
                if value_type == 7:
                    if offset + 2 > len(headers_bytes):
                        break
                    value_len = (headers_bytes[offset] << 8) | headers_bytes[offset + 1]
                    offset += 2
                    if offset + value_len > len(headers_bytes):
                        break
                    value = headers_bytes[offset: offset + value_len].decode("utf-8", errors="ignore")
                    offset += value_len
                    if name == ":event-type":
                        return value
                    continue
                if value_type == 6:
                    if offset + 2 > len(headers_bytes):
                        break
                    blob_len = (headers_bytes[offset] << 8) | headers_bytes[offset + 1]
                    offset += 2 + blob_len
                else:
                    offset += {0: 0, 1: 0, 2: 1, 3: 2, 4: 4, 5: 8, 8: 8, 9: 16}.get(value_type, 0)
            return ""

        def normalize_chunk(chunk: str, previous: str) -> tuple[str, str]:
            if not chunk:
                return "", previous
            if not previous:
                return chunk, chunk
            if chunk == previous:
                return "", previous
            if chunk.startswith(previous):
                return chunk[len(previous):], chunk
            if previous.startswith(chunk):
                return "", previous
            max_overlap = 0
            max_len = min(len(previous), len(chunk))
            for i in range(max_len, 0, -1):
                if previous.endswith(chunk[:i]):
                    max_overlap = i
                    break
            return (chunk[max_overlap:] if max_overlap else chunk), chunk

        def first_string(data: dict, *keys: str) -> str:
            for key in keys:
                value = data.get(key)
                if isinstance(value, str) and value:
                    return value
            return ""

        def first_bool(data: dict, *keys: str) -> bool:
            for key in keys:
                value = data.get(key)
                if isinstance(value, bool):
                    return value
            return False

        async def eventstream_to_sse():
            message_id = f"msg_{uuid.uuid4().hex[:24]}"
            yield sse("message_start", {
                "type": "message_start",
                "message": {
                    "id": message_id,
                    "role": "assistant",
                    "type": "message",
                    "model": kiro_model,
                    "content": [],
                    "stop_reason": None,
                    "stop_sequence": None,
                    "usage": {"input_tokens": 0, "output_tokens": 0},
                },
            })
            yield sse("content_block_start", {
                "type": "content_block_start",
                "index": 0,
                "content_block": {"type": "text", "text": ""},
            })

            output_text = []
            previous_content = ""
            previous_reasoning = ""
            text_block_open = True
            current_tool = None
            next_block_index = 1
            stop_reason = "end_turn"
            input_tokens = 0
            output_tokens = 0
            total_credits = 0.0

            def close_text_block_if_open():
                nonlocal text_block_open
                if text_block_open:
                    text_block_open = False
                    return sse("content_block_stop", {"type": "content_block_stop", "index": 0})
                return ""

            def read_token_number(obj, *keys):
                for key in keys:
                    value = obj.get(key) if isinstance(obj, dict) else None
                    if isinstance(value, (int, float)):
                        return int(value)
                    if isinstance(value, str):
                        try:
                            return int(float(value))
                        except ValueError:
                            pass
                return None

            def collect_usage(obj):
                found = []
                if isinstance(obj, dict):
                    lowered = {str(k).lower(): v for k, v in obj.items()}
                    for key in ("usage", "tokenusage", "token_usage"):
                        if isinstance(lowered.get(key), dict):
                            found.append(lowered[key])
                    found.append(obj)
                    for value in obj.values():
                        found.extend(collect_usage(value))
                elif isinstance(obj, list):
                    for value in obj:
                        found.extend(collect_usage(value))
                return found

            def update_tokens(event):
                nonlocal input_tokens, output_tokens
                for usage in collect_usage(event):
                    out = read_token_number(usage, "outputTokens", "completionTokens", "totalOutputTokens", "output_tokens", "completion_tokens", "total_output_tokens")
                    inp = read_token_number(usage, "inputTokens", "promptTokens", "totalInputTokens", "input_tokens", "prompt_tokens", "total_input_tokens")
                    total = read_token_number(usage, "totalTokens", "total_tokens")
                    if out is not None:
                        output_tokens = out
                    if inp is not None:
                        input_tokens = inp
                    elif total is not None and total > output_tokens:
                        input_tokens = total - output_tokens

            def tool_delta_events(event):
                nonlocal current_tool, next_block_index, stop_reason
                chunks = []
                tool_id = first_string(event, "toolUseId", "toolUseID", "tool_use_id", "id")
                name = first_string(event, "name", "toolName", "tool_name")
                is_stop = first_bool(event, "stop", "isStop", "done")
                if tool_id and name:
                    if current_tool is None:
                        chunks.append(close_text_block_if_open())
                        current_tool = {"toolUseID": tool_id, "name": name, "index": next_block_index, "input": ""}
                        next_block_index += 1
                        chunks.append(sse("content_block_start", {
                            "type": "content_block_start",
                            "index": current_tool["index"],
                            "content_block": {"type": "tool_use", "id": tool_id, "name": name, "input": {}},
                        }))
                    elif current_tool.get("toolUseID") != tool_id:
                        chunks.append(sse("content_block_stop", {"type": "content_block_stop", "index": current_tool["index"]}))
                        current_tool = {"toolUseID": tool_id, "name": name, "index": next_block_index, "input": ""}
                        next_block_index += 1
                        chunks.append(sse("content_block_start", {
                            "type": "content_block_start",
                            "index": current_tool["index"],
                            "content_block": {"type": "tool_use", "id": tool_id, "name": name, "input": {}},
                        }))
                elif name and current_tool is None:
                    chunks.append(close_text_block_if_open())
                    current_tool = {"toolUseID": f"toolu_{uuid.uuid4().hex[:24]}", "name": name, "index": next_block_index, "input": ""}
                    next_block_index += 1
                    chunks.append(sse("content_block_start", {
                        "type": "content_block_start",
                        "index": current_tool["index"],
                        "content_block": {"type": "tool_use", "id": current_tool["toolUseID"], "name": name, "input": {}},
                    }))
                if current_tool is not None:
                    input_value = event.get("input")
                    if isinstance(input_value, dict):
                        partial = json.dumps(input_value, ensure_ascii=False)
                        current_tool["input"] = partial
                    elif isinstance(input_value, str):
                        partial = input_value
                        current_tool["input"] += partial
                    else:
                        partial = ""
                    if partial:
                        chunks.append(sse("content_block_delta", {
                            "type": "content_block_delta",
                            "index": current_tool["index"],
                            "delta": {"type": "input_json_delta", "partial_json": partial},
                        }))
                if is_stop and current_tool is not None:
                    chunks.append(sse("content_block_stop", {"type": "content_block_stop", "index": current_tool["index"]}))
                    current_tool = None
                    stop_reason = "tool_use"
                return "".join(chunks)

            try:
                async with httpx.AsyncClient(**(await build_account_client_kwargs(account, timeout=None))) as client:
                    req = client.build_request("POST", target_url, headers=headers, json=payload)
                    response = await client.send(req, stream=True)
                    if response.status_code != 200:
                        err = await response.aread()
                        yield sse("error", {"type": "error", "error": {"type": "api_error", "message": err.decode("utf-8", errors="ignore")}})
                        return

                    buffer = b""
                    async for chunk in response.aiter_bytes():
                        buffer += chunk
                        while len(buffer) >= 12:
                            total_len, headers_len, _ = struct.unpack(">III", buffer[:12])
                            if total_len < 16:
                                buffer = buffer[12:]
                                continue
                            if len(buffer) < total_len:
                                break

                            message = buffer[:total_len]
                            buffer = buffer[total_len:]
                            headers_bytes = message[12: 12 + headers_len]
                            event_type = extract_event_type(headers_bytes)
                            payload_bytes = message[12 + headers_len: total_len - 4]
                            if not payload_bytes:
                                continue
                            try:
                                data = json.loads(payload_bytes.decode("utf-8"))
                            except Exception:
                                continue
                            update_tokens(data)

                            if event_type == "meteringEvent":
                                try:
                                    total_credits += float(data.get("usage") or 0)
                                except Exception:
                                    pass
                                continue

                            if event_type == "toolUseEvent":
                                rendered = tool_delta_events(data)
                                if rendered:
                                    yield rendered
                                continue
                            if event_type == "reasoningContentEvent":
                                reasoning_text = data.get("text") or data.get("content") or ""
                                delta, previous_reasoning = normalize_chunk(reasoning_text, previous_reasoning)
                                if delta:
                                    output_text.append(delta)
                                    yield sse("content_block_delta", {
                                        "type": "content_block_delta",
                                        "index": 0,
                                        "delta": {"type": "text_delta", "text": delta},
                                    })
                                continue
                            if event_type == "contextUsageEvent":
                                continue

                            text = data.get("content") or data.get("text") or ""
                            if not text:
                                continue
                            delta, previous_content = normalize_chunk(text, previous_content)
                            if delta:
                                output_text.append(delta)
                                yield sse("content_block_delta", {
                                    "type": "content_block_delta",
                                    "index": 0,
                                    "delta": {"type": "text_delta", "text": delta},
                                })
            except Exception as exc:
                yield sse("error", {"type": "error", "error": {"type": "api_error", "message": str(exc)}})
                return

            if current_tool is not None:
                yield sse("content_block_stop", {"type": "content_block_stop", "index": current_tool["index"]})
                stop_reason = "tool_use"
            if text_block_open:
                yield sse("content_block_stop", {"type": "content_block_stop", "index": 0})
            final_output_tokens = output_tokens or max(len("".join(output_text).split()), 1)
            final_total_tokens = max((input_tokens or 0) + final_output_tokens, 0)
            if final_total_tokens or account.get("totalCredits") or account.get("requestCount") is not None:
                try:
                    update_account_usage(account.get("id"), req_inc=1, token_inc=final_total_tokens, credit_inc=total_credits or 0)
                except Exception:
                    pass
            
            if api_key_id and final_output_tokens > 0:
                try:
                    update_api_key_usage(api_key_id, req_inc=0, token_inc=final_output_tokens)
                except Exception:
                    pass

            yield sse("message_delta", {
                "type": "message_delta",
                "delta": {"stop_reason": stop_reason, "stop_sequence": None},
                "usage": {"output_tokens": final_output_tokens},
            })
            yield sse("message_stop", {"type": "message_stop"})

        return eventstream_to_sse()
