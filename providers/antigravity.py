import os
import time
import json
import uuid
import logging
import httpx
from fastapi.responses import JSONResponse, StreamingResponse
from providers.base import BaseProvider
from core.database import load_accounts, save_accounts
from core.proxy_manager import build_account_client_kwargs
from core.env import get_required_bool_env

logger = logging.getLogger(__name__)

OAUTH_CLIENT_ID = os.getenv("ANTIGRAVITY_OAUTH_CLIENT_ID")
OAUTH_CLIENT_SECRET = os.getenv("ANTIGRAVITY_OAUTH_CLIENT_SECRET")
if not OAUTH_CLIENT_ID or not OAUTH_CLIENT_SECRET:
    raise RuntimeError("Missing ANTIGRAVITY_OAUTH_CLIENT_ID or ANTIGRAVITY_OAUTH_CLIENT_SECRET")
ANTIGRAVITY_BASE_URL = "https://daily-cloudcode-pa.googleapis.com"
STREAM_ENDPOINT = "/v1internal:streamGenerateContent"

DEFAULT_USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) VSCode/1.96.0 Chrome/128.0.6613.186 Electron/32.2.6 Safari/537.36 CloudCodeAssist/2.1.0"

def _update_and_save_account(account: dict):
    accounts = load_accounts()
    idx = next((i for i, a in enumerate(accounts) if a.get("id") == account.get("id")), None)
    if idx is not None:
        accounts[idx] = account
    else:
        accounts.append(account)
    save_accounts(accounts)

def map_antigravity_model(requested_model: str, tier_id: str = None) -> str:
    return requested_model

class AntigravityProvider(BaseProvider):

    @staticmethod
    async def fetch_available_models(account: dict) -> list:
        token_val = await AntigravityProvider.get_valid_access_token(account)
        if not token_val:
            raise RuntimeError("Không lấy được access token")
        
        project_id = account.get("projectId")
        models_res = []
        try:
            from core.env import get_required_bool_env
            async with httpx.AsyncClient(timeout=10, verify=get_required_bool_env("SSL_VERIFY")) as client:
                res = await client.post(
                    "https://cloudcode-pa.googleapis.com/v1internal:fetchAvailableModels",
                    headers={
                        "Authorization": f"Bearer {token_val}",
                        "Content-Type": "application/json",
                        "User-Agent": "antigravity/1.104.0 win32/x64",
                        "X-Client-Name": "antigravity",
                        "X-Client-Version": "1.107.0",
                        "x-request-source": "local"
                    },
                    json={"project": project_id} if project_id else {}
                )
                if res.status_code == 200:
                    data = res.json()
                    raw_models = data.get("models") or {}
                    for model_id, model_info in raw_models.items():
                        quota_info = model_info.get("quotaInfo") or {}
                        remaining_fraction = quota_info.get("remainingFraction")
                        reset_time = quota_info.get("resetTime")
                        
                        models_res.append({
                            "id": model_id,
                            "name": model_info.get("displayName") or model_id,
                            "remainingFraction": remaining_fraction,
                            "resetTime": reset_time
                        })
                    if models_res:
                        account["models"] = models_res
                        _update_and_save_account(account)
                else:
                    raise RuntimeError(f"Antigravity fetchAvailableModels failed: HTTP {res.status_code}: {res.text[:300]}")
        except Exception as exc:
            raise RuntimeError(str(exc))

        return models_res

    @staticmethod
    async def get_valid_access_token(account: dict) -> str:
        expires_at = account.get("expiresAt") or 0
        now = int(time.time())
        
        # Token needs refresh if it expires in less than 5 minutes
        needs_refresh = (expires_at == 0 or (expires_at - now < 300)) and bool(account.get("refreshToken"))
        
        if not needs_refresh:
            return account.get("accessToken") or account.get("data") or ""
            
        refresh_token = account.get("refreshToken")
        try:
            async with httpx.AsyncClient(timeout=15, verify=get_required_bool_env("SSL_VERIFY")) as client:
                resp = await client.post(
                    "https://oauth2.googleapis.com/token",
                    data={
                        "client_id": OAUTH_CLIENT_ID,
                        "client_secret": OAUTH_CLIENT_SECRET,
                        "refresh_token": refresh_token,
                        "grant_type": "refresh_token",
                    }
                )
                if resp.status_code != 200:
                    logger.warning(f"Antigravity token refresh failed for {account.get('email')}: {resp.text}")
                    return account.get("accessToken") or ""
                    
                data = resp.json()
                new_access = data.get("access_token")
                expires_in = data.get("expires_in", 3600)
                
                account["accessToken"] = new_access
                account["expiresAt"] = int(time.time()) + expires_in
                
                # Fetch new project ID if none
                if not account.get("projectId"):
                    try:
                        project_resp = await client.post(
                            "https://cloudcode-pa.googleapis.com/v1internal:loadCodeAssist",
                            headers={
                                "Authorization": f"Bearer {new_access}",
                                "Content-Type": "application/json",
                                "User-Agent": DEFAULT_USER_AGENT
                            },
                            json={"metadata": {"ideType": "ANTIGRAVITY"}}
                        )
                        if project_resp.status_code == 200:
                            project_data = project_resp.json()
                            account["projectId"] = project_data.get("cloudaicompanionProject")
                    except Exception as e:
                        logger.warning(f"Failed to fetch projectId on token refresh: {e}")
                        
                _update_and_save_account(account)
                return new_access
        except Exception as e:
            logger.error(f"Antigravity token refresh exception: {e}")
            return account.get("accessToken") or ""

    @staticmethod
    async def check_credit(account: dict) -> dict:
        try:
            token = await AntigravityProvider.get_valid_access_token(account)
            if not token:
                return {"success": False, "error": "No access token"}
                
            async with httpx.AsyncClient(timeout=15, verify=get_required_bool_env("SSL_VERIFY")) as client:
                # 1. Fetch user info
                user_info_resp = await client.get(
                    "https://www.googleapis.com/oauth2/v1/userinfo?alt=json",
                    headers={"Authorization": f"Bearer {token}"}
                )
                email = account.get("email")
                if user_info_resp.status_code == 200:
                    email = user_info_resp.json().get("email") or email
                    
                # 2. Check models to verify project ID is active
                project_id = account.get("projectId")
                plan_name = "Antigravity Cloud Assist"
                project_resp_code = 0
                
                try:
                    project_resp = await client.post(
                        "https://cloudcode-pa.googleapis.com/v1internal:loadCodeAssist",
                        headers={
                            "Authorization": f"Bearer {token}",
                            "Content-Type": "application/json",
                            "User-Agent": DEFAULT_USER_AGENT
                        },
                        json={"metadata": {"ideType": "ANTIGRAVITY"}}
                    )
                    project_resp_code = project_resp.status_code
                    if project_resp.status_code == 200:
                        project_data = project_resp.json()
                        project_id = project_data.get("cloudaicompanionProject") or project_id
                        tier_name = project_data.get("currentTier", {}).get("name")
                        tier_id = project_data.get("currentTier", {}).get("id")
                        if tier_name:
                            plan_name = f"Antigravity ({tier_name})"
                        account["projectId"] = project_id
                        account["tierId"] = tier_id
                        _update_and_save_account(account)
                except Exception:
                    pass
                
                # Check models endpoint (optional, might return 403 on standard accounts)
                models_resp = None
                try:
                    models_resp = await client.post(
                        "https://cloudcode-pa.googleapis.com/v1internal:fetchAvailableModels",
                        headers={
                            "Authorization": f"Bearer {token}",
                            "Content-Type": "application/json",
                            "User-Agent": "antigravity/1.104.0 win32/x64",
                            "X-Client-Name": "antigravity",
                            "X-Client-Version": "1.107.0",
                            "x-request-source": "local"
                        },
                        json={"project": project_id} if project_id else {}
                    )
                except Exception:
                    pass
                
                checked_at = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
                
                # Decide status
                models_list = []
                if models_resp and models_resp.status_code == 200:
                    try:
                        data = models_resp.json()
                        raw_models = data.get("models") or {}
                        for model_id, model_info in raw_models.items():
                            quota_info = model_info.get("quotaInfo") or {}
                            remaining_fraction = quota_info.get("remainingFraction")
                            reset_time = quota_info.get("resetTime")
                            models_list.append({
                                "id": model_id,
                                "name": model_info.get("displayName") or model_id,
                                "remainingFraction": remaining_fraction,
                                "resetTime": reset_time
                            })
                        account["models"] = models_list
                    except Exception as e:
                        logger.warning(f"Failed to parse models in check_credit: {e}")
                elif models_resp and models_resp.status_code == 403:
                    # Standard accounts return 403 on fetchAvailableModels but can still chat
                    plan_name += " (Quota Hidden)"
                else:
                    # If both userinfo and loadCodeAssist failed, return False
                    if user_info_resp.status_code != 200 and project_resp_code != 200:
                        err_text = models_resp.text if models_resp else "Connection error"
                        status_c = models_resp.status_code if models_resp else 500
                        return {"success": False, "error": f"Failed to check account: {status_c} {err_text}"}
                
                account["banStatus"] = "ACTIVE"
                account["lastError"] = ""
                account["lastRefresh"] = checked_at
                _update_and_save_account(account)
                
                return {
                    "success": True,
                    "plan": plan_name,
                    "email": email,
                    "used": 0,
                    "total": -1,
                    "checkedAt": checked_at,
                    "models": models_list or account.get("models", []),
                }
        except Exception as e:
            return {"success": False, "error": str(e)}

    @staticmethod
    async def fetch_available_models(account: dict) -> list:
        token_val = await AntigravityProvider.get_valid_access_token(account)
        if not token_val:
            raise RuntimeError("Không lấy được access token")

        project_id = account.get("projectId")
        models_res = []
        async with httpx.AsyncClient(timeout=10, verify=get_required_bool_env("SSL_VERIFY")) as client:
            res = await client.post(
                "https://cloudcode-pa.googleapis.com/v1internal:fetchAvailableModels",
                headers={
                    "Authorization": f"Bearer {token_val}",
                    "Content-Type": "application/json",
                    "User-Agent": "antigravity/1.104.0 win32/x64",
                    "X-Client-Name": "antigravity",
                    "X-Client-Version": "1.107.0",
                    "x-request-source": "local",
                },
                json={"project": project_id} if project_id else {},
            )
            if res.status_code != 200:
                raise RuntimeError(f"Antigravity fetchAvailableModels failed: HTTP {res.status_code}: {res.text[:300]}")

            raw_models = (res.json().get("models") or {})
            for model_id, model_info in raw_models.items():
                quota_info = model_info.get("quotaInfo") or {}
                models_res.append({
                    "id": model_id,
                    "name": model_info.get("displayName") or model_id,
                    "remainingFraction": quota_info.get("remainingFraction"),
                    "resetTime": quota_info.get("resetTime"),
                })

        if models_res:
            account["models"] = models_res
            _update_and_save_account(account)
        return models_res

    @staticmethod
    async def test_connectivity(account: dict, target_model_id: str) -> dict:
        live_models = await AntigravityProvider.fetch_available_models(account)
        live_models = [item for item in live_models if isinstance(item, dict)]
        live_model_ids = {
            item.get("id") or item.get("modelId")
            for item in live_models
            if item.get("id") or item.get("modelId")
        }
        if not live_model_ids:
            raise RuntimeError("API Antigravity không trả danh sách model khả dụng cho account này.")

        matched_model = next((
            item for item in live_models
            if (item.get("id") or item.get("modelId")) == target_model_id
        ), None)
        if not matched_model:
            raise RuntimeError(
                f"Model '{target_model_id}' không có trong danh sách model Antigravity lấy từ API. "
                f"Model hợp lệ: {', '.join(sorted(live_model_ids)[:12])}"
            )

        remaining = matched_model.get("remainingFraction")
        reset_time = matched_model.get("resetTime")
        quota_note = ""
        if remaining is not None:
            quota_note += f" quota={remaining}"
        if reset_time:
            quota_note += f" reset={reset_time}"
        return {
            "success": True,
            "status": "ok",
            "message": f"Model Antigravity khả dụng qua API: {target_model_id}.{quota_note}",
        }

    @staticmethod
    async def generate_response(account: dict, path: str, body: dict, req_headers: dict, api_key_id: str = None):
        token = await AntigravityProvider.get_valid_access_token(account)
        if not token:
            raise RuntimeError("No access token available for Antigravity")
            
        model = body.get("model")
        if not model:
            return JSONResponse(status_code=400, content={"error": "Missing model"})
        tier_id = account.get("tierId")
        model = map_antigravity_model(model, tier_id)
        
        # Build contents from Anthropic-formatted messages
        messages = body.get("messages") or []
        contents = []
        for msg in messages:
            role = "model" if msg.get("role") == "assistant" else msg.get("role", "user")
            content = msg.get("content") or ""
            
            parts = []
            if isinstance(content, str):
                parts.append({"text": content})
            elif isinstance(content, list):
                for block in content:
                    if not isinstance(block, dict):
                        continue
                    block_type = block.get("type")
                    if block_type == "text":
                        parts.append({"text": block.get("text") or ""})
                    elif block_type == "image" and block.get("source", {}).get("type") == "base64":
                        parts.append({
                            "inlineData": {
                                "mimeType": block["source"]["media_type"],
                                "data": block["source"]["data"]
                            }
                        })
                    elif block_type == "tool_use":
                        parts.append({
                            "functionCall": {
                                "name": block.get("name") or "tool",
                                "args": block.get("input") or {},
                                "id": block.get("id") or f"toolu_{uuid.uuid4().hex[:24]}"
                            }
                        })
                    elif block_type == "tool_result":
                        parts.append({
                            "functionResponse": {
                                "name": block.get("name") or "tool",
                                "response": {"result": block.get("content") or ""},
                                "id": block.get("tool_use_id") or block.get("id") or ""
                            }
                        })
            if not parts:
                parts = [{"text": "[No text]"}]
            contents.append({"role": role, "parts": parts})
            
        # Build system instruction
        system_text = body.get("system") or ""
        antigravity_identity = "You are Antigravity, a powerful agentic AI coding assistant designed by the Google Deepmind team working on Advanced Agentic Coding."
        if system_text:
            antigravity_identity += f"\n\nAdditional instructions:\n{system_text}"
            
        system_instruction = {
            "role": "user",
            "parts": [
                {"text": antigravity_identity},
                {"text": "\n--- [SYSTEM_PROMPT_END] ---"}
            ]
        }
        
        # Session & Project ID
        session_id = "-" + str(abs(hash(contents[0]["parts"][0].get("text") or "") * 1000000000) if contents else str(uuid.uuid4()))
        project_id = account.get("projectId") or "unknown"
        
        inner_request = {
            "contents": contents,
            "sessionId": session_id,
            "safetySettings": [
                {"category": "HARM_CATEGORY_HARASSMENT", "threshold": "OFF"},
                {"category": "HARM_CATEGORY_HATE_SPEECH", "threshold": "OFF"},
                {"category": "HARM_CATEGORY_SEXUALLY_EXPLICIT", "threshold": "OFF"},
                {"category": "HARM_CATEGORY_DANGEROUS_CONTENT", "threshold": "OFF"},
                {"category": "HARM_CATEGORY_CIVIC_INTEGRITY", "threshold": "OFF"}
            ],
            "systemInstruction": system_instruction,
            "generationConfig": {
                "maxOutputTokens": 64000,
                "stopSequences": ["\n\nHuman:", "[DONE]"]
            }
        }
        
        # Tools & Tool Choice mapping
        tools = body.get("tools") or []
        if tools and "claude" in model.lower():
            declarations = []
            for t in tools:
                declarations.append({
                    "name": t.get("name"),
                    "description": t.get("description") or "",
                    "parameters": t.get("input_schema") or {"type": "object", "properties": {}}
                })
            inner_request["tools"] = [{"functionDeclarations": declarations}]
            
            tool_choice = body.get("tool_choice")
            if tool_choice:
                choice_type = tool_choice.get("type", "auto")
                if choice_type == "none":
                    inner_request["toolConfig"] = {"functionCallingConfig": {"mode": "NONE"}}
                elif choice_type == "any":
                    inner_request["toolConfig"] = {"functionCallingConfig": {"mode": "ANY"}}
                elif choice_type == "tool":
                    inner_request["toolConfig"] = {
                        "functionCallingConfig": {
                            "mode": "ANY",
                            "allowedFunctionNames": [tool_choice.get("name")]
                        }
                    }
                else:
                    inner_request["toolConfig"] = {"functionCallingConfig": {"mode": "VALIDATED"}}
                    
        antigravity_payload = {
            "model": model,
            "userAgent": DEFAULT_USER_AGENT,
            "requestType": "agent",
            "project": project_id,
            "requestId": f"agent-{uuid.uuid4()}",
            "request": inner_request
        }
        
        target_url = f"{ANTIGRAVITY_BASE_URL}{STREAM_ENDPOINT}?alt=sse"
        
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {token}",
            "User-Agent": DEFAULT_USER_AGENT,
            "Accept": "text/event-stream"
        }
        
        is_stream = body.get("stream", False)
        
        if is_stream:
            async def stream_gen():
                message_id = f"msg_{uuid.uuid4().hex[:24]}"
                yield f"event: message_start\ndata: {json.dumps({'type': 'message_start', 'message': {'id': message_id, 'role': 'assistant', 'type': 'message', 'model': model, 'content': [], 'stop_reason': None, 'stop_sequence': None, 'usage': {'input_tokens': 0, 'output_tokens': 0}}}, ensure_ascii=False)}\n\n"
                
                block_index = 0
                text_block_started = False
                has_tool_use = False
                output_tokens = 0
                
                client_kwargs = await build_account_client_kwargs(account, timeout=None)
                async with httpx.AsyncClient(**client_kwargs) as client:
                    async with client.stream("POST", target_url, headers=headers, json=antigravity_payload) as response:
                        if response.status_code != 200:
                            err_body = await response.aread()
                            yield f"event: error\ndata: {json.dumps({'type': 'error', 'error': {'type': 'api_error', 'message': err_body.decode('utf-8', errors='ignore')[:1000]}}, ensure_ascii=False)}\n\n"
                            return
                            
                        async for line in response.aiter_lines():
                            if not line.startswith("data:"):
                                continue
                            raw = line[5:].strip()
                            if not raw or raw == "[DONE]":
                                continue
                                
                            try:
                                parsed = json.loads(raw)
                            except Exception:
                                continue
                                
                            response_data = parsed.get("response", parsed)
                            
                            # 1. Handle OpenAI format (choices -> delta -> content/tool_calls)
                            choices = response_data.get("choices") or []
                            for choice in choices:
                                delta = choice.get("delta") or {}
                                
                                text_val = delta.get("content")
                                if text_val:
                                    if not text_block_started:
                                        yield f"event: content_block_start\ndata: {json.dumps({'type': 'content_block_start', 'index': block_index, 'content_block': {'type': 'text', 'text': ''}}, ensure_ascii=False)}\n\n"
                                        text_block_started = True
                                    yield f"event: content_block_delta\ndata: {json.dumps({'type': 'content_block_delta', 'index': block_index, 'delta': {'type': 'text_delta', 'text': text_val}}, ensure_ascii=False)}\n\n"
                                    
                                tool_calls = delta.get("tool_calls") or []
                                for tc in tool_calls:
                                    func = tc.get("function") or {}
                                    name = func.get("name")
                                    args_str = func.get("arguments") or ""
                                    
                                    if text_block_started:
                                        yield f"event: content_block_stop\ndata: {json.dumps({'type': 'content_block_stop', 'index': block_index}, ensure_ascii=False)}\n\n"
                                        block_index += 1
                                        text_block_started = False
                                        
                                    has_tool_use = True
                                    tool_id = tc.get("id") or f"toolu_{uuid.uuid4().hex[:24]}"
                                    
                                    yield f"event: content_block_start\ndata: {json.dumps({'type': 'content_block_start', 'index': block_index, 'content_block': {'type': 'tool_use', 'id': tool_id, 'name': name, 'input': {}}}, ensure_ascii=False)}\n\n"
                                    if args_str:
                                        yield f"event: content_block_delta\ndata: {json.dumps({'type': 'content_block_delta', 'index': block_index, 'delta': {'type': 'input_json_delta', 'partial_json': args_str}}, ensure_ascii=False)}\n\n"
                                    yield f"event: content_block_stop\ndata: {json.dumps({'type': 'content_block_stop', 'index': block_index}, ensure_ascii=False)}\n\n"
                                    block_index += 1

                            # 2. Handle Gemini format (candidates -> content -> parts -> text/functionCall)
                            candidates = response_data.get("candidates") or []
                            for candidate in candidates:
                                parts = candidate.get("content", {}).get("parts") or []
                                for part in parts:
                                    if part.get("text"):
                                        if not text_block_started:
                                            yield f"event: content_block_start\ndata: {json.dumps({'type': 'content_block_start', 'index': block_index, 'content_block': {'type': 'text', 'text': ''}}, ensure_ascii=False)}\n\n"
                                            text_block_started = True
                                        yield f"event: content_block_delta\ndata: {json.dumps({'type': 'content_block_delta', 'index': block_index, 'delta': {'type': 'text_delta', 'text': part['text']}}, ensure_ascii=False)}\n\n"
                                    if part.get("functionCall"):
                                        if text_block_started:
                                            yield f"event: content_block_stop\ndata: {json.dumps({'type': 'content_block_stop', 'index': block_index}, ensure_ascii=False)}\n\n"
                                            block_index += 1
                                            text_block_started = False
                                        has_tool_use = True
                                        tool_id = part["functionCall"].get("id") or f"toolu_{uuid.uuid4().hex[:24]}"
                                        tool_name = part["functionCall"].get("name")
                                        args = part["functionCall"].get("args") or {}
                                        
                                        yield f"event: content_block_start\ndata: {json.dumps({'type': 'content_block_start', 'index': block_index, 'content_block': {'type': 'tool_use', 'id': tool_id, 'name': tool_name, 'input': {}}}, ensure_ascii=False)}\n\n"
                                        if args:
                                            partial_json = json.dumps(args, ensure_ascii=False)
                                            yield f"event: content_block_delta\ndata: {json.dumps({'type': 'content_block_delta', 'index': block_index, 'delta': {'type': 'input_json_delta', 'partial_json': partial_json}}, ensure_ascii=False)}\n\n"
                                        yield f"event: content_block_stop\ndata: {json.dumps({'type': 'content_block_stop', 'index': block_index}, ensure_ascii=False)}\n\n"
                                        block_index += 1
                                        
                            usage = response_data.get("usageMetadata") or response_data.get("usage")
                            if usage:
                                output_tokens = (usage.get("candidatesTokenCount") or usage.get("completion_tokens") or 0) + (usage.get("thoughtsTokenCount") or 0)
                                    
                if text_block_started:
                    yield f"event: content_block_stop\ndata: {json.dumps({'type': 'content_block_stop', 'index': block_index}, ensure_ascii=False)}\n\n"
                
                stop_reason = "tool_use" if has_tool_use else "end_turn"
                yield f"event: message_delta\ndata: {json.dumps({'type': 'message_delta', 'delta': {'stop_reason': stop_reason, 'stop_sequence': None}, 'usage': {'output_tokens': output_tokens}}, ensure_ascii=False)}\n\n"
                yield f"event: message_stop\ndata: {json.dumps({'type': 'message_stop'}, ensure_ascii=False)}\n\n"
                
            return stream_gen()
        else:
            client_kwargs = await build_account_client_kwargs(account, timeout=120.0)
            async with httpx.AsyncClient(**client_kwargs) as client:
                resp = await client.post(target_url, headers=headers, json=antigravity_payload)
                if resp.status_code != 200:
                    return JSONResponse(status_code=resp.status_code, content={"error": resp.text})
                    
                chunks = []
                buffer = ""
                for line in resp.text.splitlines():
                    if line.startswith("data:"):
                        raw = line[5:].strip()
                        if raw and raw != "[DONE]":
                            try:
                                chunks.append(json.loads(raw))
                            except Exception:
                                pass
                                
                if not chunks:
                    return JSONResponse(status_code=502, content={"error": "Empty response from Antigravity upstream"})
                    
                content_blocks = []
                has_tool_use = False
                output_tokens = 0
                
                for chunk in chunks:
                    responseData = chunk.get("response", chunk)
                    
                    # 1. OpenAI format
                    choices = responseData.get("choices") or []
                    for choice in choices:
                        delta = choice.get("delta") or {}
                        text_val = delta.get("content")
                        if text_val:
                            if content_blocks and content_blocks[-1]["type"] == "text":
                                content_blocks[-1]["text"] += text_val
                            else:
                                content_blocks.append({"type": "text", "text": text_val})
                        
                        tool_calls = delta.get("tool_calls") or []
                        for tc in tool_calls:
                            func = tc.get("function") or {}
                            has_tool_use = True
                            tool_id = tc.get("id") or f"toolu_{uuid.uuid4().hex[:24]}"
                            
                            args_str = func.get("arguments") or ""
                            existing_tool = next((b for b in content_blocks if b["type"] == "tool_use" and b["id"] == tool_id), None)
                            if existing_tool:
                                if not isinstance(existing_tool["input"], str):
                                    existing_tool["input"] = ""
                                existing_tool["input"] += args_str
                            else:
                                content_blocks.append({
                                    "type": "tool_use",
                                    "id": tool_id,
                                    "name": func.get("name"),
                                    "input": args_str
                                })
                                
                    # 2. Gemini format
                    candidates = responseData.get("candidates") or []
                    for candidate in candidates:
                        parts = candidate.get("content", {}).get("parts") or []
                        for part in parts:
                            if part.get("text"):
                                if content_blocks and content_blocks[-1]["type"] == "text":
                                    content_blocks[-1]["text"] += part["text"]
                                else:
                                    content_blocks.append({"type": "text", "text": part["text"]})
                            if part.get("functionCall"):
                                has_tool_use = True
                                tool_id = part["functionCall"].get("id") or f"toolu_{uuid.uuid4().hex[:24]}"
                                content_blocks.append({
                                    "type": "tool_use",
                                    "id": tool_id,
                                    "name": part["functionCall"].get("name"),
                                    "input": part["functionCall"].get("args") or {}
                                })
                                
                    usage = responseData.get("usageMetadata") or responseData.get("usage")
                    if usage:
                        output_tokens = (usage.get("candidatesTokenCount") or usage.get("completion_tokens") or 0) + (usage.get("thoughtsTokenCount") or 0)

                for b in content_blocks:
                    if b["type"] == "tool_use" and isinstance(b["input"], str):
                        try:
                            b["input"] = json.loads(b["input"]) if b["input"].strip() else {}
                        except Exception:
                            b["input"] = {}
                        
                message_id = f"msg_{uuid.uuid4().hex[:24]}"
                stop_reason = "tool_use" if has_tool_use else "end_turn"
                
                return JSONResponse(content={
                    "id": message_id,
                    "type": "message",
                    "role": "assistant",
                    "model": model,
                    "content": content_blocks,
                    "stop_reason": stop_reason,
                    "stop_sequence": None,
                    "usage": {"input_tokens": 0, "output_tokens": output_tokens}
                })
