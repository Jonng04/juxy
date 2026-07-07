import datetime


def build_usage_payload(
    *,
    start_time: datetime.datetime,
    user_id: str,
    endpoint: str,
    model: str,
    target_model: str,
    provider: str,
    account_provider: str,
    account_label: str,
    account_id: str,
    status: str,
    tokens: int,
    ip: str,
    duration_ms: int | None = None,
    error: str | None = None,
) -> dict:
    payload = {
        "time": start_time.isoformat(),
        "userId": user_id,
        "endpoint": endpoint,
        "model": model,
        "targetModel": target_model,
        "provider": provider,
        "accountProvider": account_provider,
        "account": account_label,
        "accountId": account_id,
        "status": status,
        "tokens": tokens,
        "ip": ip,
    }
    if duration_ms is not None:
        payload["duration"] = duration_ms
    if error:
        payload["error"] = error[:500]
    return payload


def record_non_stream_success(payload: dict, api_key_id: str, account_id: str, input_tokens: int):
    from core.database import record_usage, update_api_key_usage, update_account_usage

    update_api_key_usage(api_key_id, req_inc=1, token_inc=input_tokens)
    update_account_usage(account_id, req_inc=1, token_inc=input_tokens, credit_inc=0)
    record_usage(payload)


async def log_stream_wrapper(gen, log_payload, start_time, api_key_id=None, account_id=None, input_tokens=0):
    import json as _json
    output_tokens = 0
    try:
        async for chunk in gen:
            # Parse SSE chunks to extract output token usage
            if isinstance(chunk, (bytes, bytearray)):
                text = chunk.decode("utf-8", errors="ignore")
            else:
                text = str(chunk)
            for line in text.splitlines():
                if line.startswith("data:"):
                    raw = line[5:].strip()
                    if raw and raw != "[DONE]":
                        try:
                            evt = _json.loads(raw)
                            # Anthropic: message_delta event carries output token count
                            usage = evt.get("usage") or {}
                            if usage.get("output_tokens"):
                                output_tokens = usage["output_tokens"]
                            # OpenAI-compat: usage in final chunk
                            if evt.get("usage") and evt["usage"].get("completion_tokens"):
                                output_tokens = evt["usage"]["completion_tokens"]
                        except Exception:
                            pass
            yield chunk
    except Exception as e:
        log_payload["status"] = "error"
        log_payload["error"] = str(e)[:500]
        raise
    finally:
        log_payload["duration"] = int((datetime.datetime.now(datetime.timezone.utc) - start_time).total_seconds() * 1000)
        log_payload["output_tokens"] = output_tokens
        total_tokens = input_tokens + output_tokens
        log_payload["tokens"] = total_tokens
        from core.database import record_usage, update_api_key_usage, update_account_usage
        if api_key_id:
            update_api_key_usage(api_key_id, req_inc=1, token_inc=total_tokens)
        if account_id:
            update_account_usage(account_id, req_inc=1, token_inc=total_tokens, credit_inc=0)
        record_usage(log_payload)

