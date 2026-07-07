import datetime
from fastapi import APIRouter, Request, HTTPException
from services.api_key_service import require_api_key, apply_api_key_rate_limiting
from services.proxy_forwarding_service import forward_request_to_provider
from services.model_catalog_service import find_model_by_request_model
from providers.translator import estimate_messages_tokens, openai_to_anthropic_messages, openai_system_prompt

router = APIRouter()



@router.post("/v1/messages/count_tokens")
@router.post("/messages/count_tokens")
async def count_tokens_endpoint(request: Request):
    require_api_key(request)
    try:
        body = await request.json()
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid JSON body")
    return {"input_tokens": estimate_messages_tokens(body)}


@router.api_route("/v1/{path:path}", methods=["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS", "HEAD"])
async def proxy_anthropic(path: str, request: Request):
    if request.headers.get("x-kiro-pool-hop"):
        raise HTTPException(status_code=508, detail="Provider node points back to this proxy. Use the real upstream provider base URL, not this proxy/ngrok URL.")

    key_obj = require_api_key(request)

    try:
        body = await request.json()
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid JSON body")
        
    input_tokens = 0
    try:
        input_tokens = estimate_messages_tokens(body)
    except Exception:
        pass
        
    apply_api_key_rate_limiting(key_obj, body, input_tokens)

    request_model = body.get("model")
    start_time = datetime.datetime.now(datetime.timezone.utc)
    client_ip = request.headers.get("x-forwarded-for", request.client.host if request.client else "").split(",")[0].strip()
    route_model = find_model_by_request_model(request_model) if request_model else None
    
    # Determine which type of account this model requires
    model_provider = route_model.get("provider", "kiro") if route_model else "kiro"
    account_provider = "kiro" if model_provider == "anthropic" else model_provider

    # Kiro natively expects Anthropic format (extracts system prompt out of messages)
    # Codex natively expects OpenAI format (system prompt stays inside messages)
    if path in ("chat/completions", "v1/chat/completions") and model_provider != "codex":
        body["messages"] = openai_to_anthropic_messages(body.get("messages", []))
        system_prompt = openai_system_prompt(body.get("messages", []))
        if system_prompt:
            body["system"] = system_prompt

    if route_model and route_model.get("targetModelId"):
        body["model"] = route_model["targetModelId"]

    return await forward_request_to_provider(
        path=path,
        body=body,
        headers=dict(request.headers),
        request_model=request_model,
        account_provider=account_provider,
        model_provider=model_provider,
        routing_group=key_obj.get("routingGroup", "default"),
        key_obj=key_obj,
        start_time=start_time,
        client_ip=client_ip,
        input_tokens=input_tokens,
    )

