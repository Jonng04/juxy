import datetime
import random
import time
from fastapi import HTTPException, Request

from core.database import load_api_keys

api_key_call_history: dict[str, list[dict[str, float | int]]] = {}


def require_api_key(request: Request) -> dict:
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Unauthorized")
    token = auth_header.split(" ")[1]

    api_keys = load_api_keys()
    if not api_keys:
        from core.settings import settings
        if not settings.get("requireApiKey", True):
            return {"token": token, "routingGroup": "default"}
        raise HTTPException(status_code=401, detail="No API Keys configured")

    key_obj = next((k for k in api_keys if k["token"] == token), None)
    if not key_obj:
        raise HTTPException(status_code=401, detail="Invalid API Key")

    if not key_obj.get("active", True):
        raise HTTPException(status_code=403, detail="API Key has been deactivated")

    expires_at_str = key_obj.get("expiresAt")
    if expires_at_str:
        try:
            expires_at = datetime.datetime.fromisoformat(expires_at_str)
            if datetime.datetime.now() > expires_at:
                raise HTTPException(status_code=403, detail="API Key has expired")
        except HTTPException:
            raise
        except Exception:
            pass

    limit_req = key_obj.get("limitRequests")
    used_req = key_obj.get("usedRequests", 0)
    if limit_req is not None and used_req >= limit_req:
        raise HTTPException(status_code=403, detail="API Key total request limit reached")

    limit_tok = key_obj.get("limitTokens")
    used_tok = key_obj.get("usedTokens", 0)
    if limit_tok is not None and used_tok >= limit_tok:
        raise HTTPException(status_code=403, detail="API Key total token limit reached")

    return key_obj


def apply_api_key_rate_limiting(key_obj: dict, body: dict, input_tokens: int = 0):
    token = key_obj["token"]
    now = time.time()
    one_minute_ago = now - 60.0

    if token not in api_key_call_history:
        api_key_call_history[token] = []

    api_key_call_history[token] = [
        r for r in api_key_call_history[token] if r["time"] > one_minute_ago
    ]

    if random.random() < 0.05:
        expired_keys = [
            k for k, hist in api_key_call_history.items()
            if not hist or hist[-1]["time"] <= one_minute_ago
        ]
        for k in expired_keys:
            if k != token:
                del api_key_call_history[k]

    history = api_key_call_history[token]
    current_rpm = len(history)
    current_tpm = sum(r["tokens"] for r in history)

    rpm_limit = key_obj.get("rateLimitRPM")
    tpm_limit = key_obj.get("rateLimitTPM")

    if rpm_limit is not None and current_rpm >= rpm_limit:
        raise HTTPException(
            status_code=429,
            detail=f"Rate limit exceeded: RPM limit is {rpm_limit}. Current RPM is {current_rpm}."
        )

    if tpm_limit is not None and (current_tpm + input_tokens) > tpm_limit:
        raise HTTPException(
            status_code=429,
            detail=f"Rate limit exceeded: TPM limit is {tpm_limit}. Current TPM is {current_tpm}."
        )

    # RBAC: Check Allowed Models
    allowed_models = key_obj.get("allowedModels")
    request_model = body.get("model")
    if allowed_models and isinstance(allowed_models, list) and len(allowed_models) > 0:
        if request_model not in allowed_models:
            raise HTTPException(
                status_code=403, 
                detail=f"API Key does not have permission to use model: {request_model}. Allowed models: {', '.join(allowed_models)}"
            )

    # Daily Quota Check
    daily_limit = key_obj.get("dailyTokenLimit")
    if daily_limit:
        today_str = datetime.datetime.now().strftime("%Y-%m-%d")
        last_reset = key_obj.get("lastResetDate")
        daily_used = key_obj.get("dailyUsedTokens", 0)
        
        # Reset if it's a new day
        if last_reset != today_str:
            daily_used = 0
            
        if daily_used + input_tokens > daily_limit:
            raise HTTPException(
                status_code=429,
                detail=f"Daily token limit reached for this API Key. Limit: {daily_limit}. Used today: {daily_used}."
            )

    history.append({"time": now, "tokens": input_tokens})
