import asyncio
import datetime
import random
import time
from fastapi import HTTPException
from fastapi.responses import StreamingResponse, Response

from core.database import load_accounts, record_usage, save_accounts
from providers.factory import ProviderFactory
from services.proxy_usage_service import build_usage_payload, log_stream_wrapper, record_non_stream_success
from services.telegram_notification_service import notify_error, notify_quota

async def forward_request_to_provider(
    path: str,
    body: dict,
    headers: dict,
    request_model: str,
    account_provider: str,
    model_provider: str,
    routing_group: str,
    key_obj: dict,
    start_time: datetime.datetime,
    client_ip: str,
    input_tokens: int
):
    accounts = load_accounts()
    if not accounts:
        raise HTTPException(status_code=503, detail="No account available")

    now_ts = int(time.time())
    shuffled_accounts = [
        acc for acc in accounts
        if acc.get("enabled") is not False 
        and acc.get("banStatus", "ACTIVE") == "ACTIVE"
        and routing_group in acc.get("groups", ["default"])
        and acc.get("provider", "kiro") == account_provider
        and acc.get("quotaCooldownUntil", 0) < now_ts
    ]
    
    if not shuffled_accounts:
        raise HTTPException(status_code=503, detail=f"Không có tài khoản hoạt động nào trong nhóm định tuyến '{routing_group}'")
        
    random.shuffle(shuffled_accounts)
    failures = []
    
    for account in shuffled_accounts:
        provider = account.get("provider", "kiro")
        account_label = account.get("email") or account.get("id") or "unknown"
        account_id = account.get("id") or ""
        try:
            provider_cls = ProviderFactory.get_provider(provider)
            result = await provider_cls.generate_response(account, path, body, headers, api_key_id=key_obj["id"])
                
            if isinstance(result, Response):
                duration_ms = int((datetime.datetime.now(datetime.timezone.utc) - start_time).total_seconds() * 1000)
                payload = build_usage_payload(
                    start_time=start_time,
                    user_id=key_obj["name"],
                    endpoint=path,
                    model=request_model,
                    target_model=body.get("model", request_model),
                    provider=provider,
                    account_provider=account_provider,
                    account_label=account_label,
                    account_id=account_id,
                    status="success",
                    duration_ms=duration_ms,
                    tokens=input_tokens,
                    ip=client_ip,
                )
                record_non_stream_success(payload, key_obj["id"], account_id, input_tokens)
                return result
                
            log_payload = build_usage_payload(
                start_time=start_time,
                user_id=key_obj["name"],
                endpoint=path,
                model=request_model,
                target_model=body.get("model", request_model),
                provider=provider,
                account_provider=account_provider,
                account_label=account_label,
                account_id=account_id,
                status="success",
                tokens=input_tokens,
                ip=client_ip,
            )
            return StreamingResponse(
                log_stream_wrapper(result, log_payload, start_time, api_key_id=key_obj["id"], account_id=account_id, input_tokens=input_tokens),
                media_type="text/event-stream",
                headers={
                    "Cache-Control": "no-cache",
                    "Connection": "keep-alive",
                    "X-Accel-Buffering": "no",
                },
            )
        except Exception as exc:
            error_msg = str(exc)
            duration_ms = int((datetime.datetime.now(datetime.timezone.utc) - start_time).total_seconds() * 1000)
            record_usage(build_usage_payload(
                start_time=start_time,
                user_id=key_obj["name"],
                endpoint=path,
                model=request_model,
                target_model=body.get("model", request_model),
                provider=provider,
                account_provider=account_provider,
                account_label=account_label,
                account_id=account_id,
                status="error",
                duration_ms=duration_ms,
                tokens=input_tokens,
                ip=client_ip,
                error=error_msg,
            ))
            failures.append(f"{account_label}: {error_msg}")

            # Check if it's a quota error
            is_quota_error = any(k in error_msg.lower() for k in [
                "quota exceeded", "insufficient_quota", "usage limit", 
                "rate limit", "429", "403 quota", "resource exhausted",
                "too many requests"
            ])
            if is_quota_error:
                account["quotaCooldownUntil"] = int(time.time()) + 6 * 3600  # 6 hours cooldown
                account["lastError"] = "Tạm ngưng do quá tải/hết quota (Cooldown 6h)"
                # update the main list
                for a in accounts:
                    if a.get("id") == account_id:
                        a["quotaCooldownUntil"] = account["quotaCooldownUntil"]
                        a["lastError"] = account["lastError"]
                        break
                save_accounts(accounts)
                asyncio.create_task(notify_quota(
                    "Kiro Pool - Quota Exceeded",
                    f"Provider: {provider}\nAccount: {account_label}\nError: {error_msg}\nAction: Cooldown 6h"
                ))
            else:
                asyncio.create_task(notify_error(
                    "Kiro Pool provider error",
                    f"Provider: {provider}\nAccount: {account_label}\nModel: {request_model}\nTarget: {body.get('model', request_model)}\nError: {error_msg}",
                ))
            continue

    raise HTTPException(status_code=503, detail=f"All accounts failed: {'; '.join(failures[:3])}")
