import logging

from core.database import load_accounts
from core.models_db import models, custom_models, save_models, merge_live_models, merge_catalog_models
from providers.factory import ProviderFactory
from providers.kiro import KiroProvider

logger = logging.getLogger(__name__)

async def sync_kiro_models_from_live_catalog() -> list:
    accounts = load_accounts()
    if not accounts:
        return merge_catalog_models(models, custom_models)

    last_error = None
    sync_failures = []
    all_live_models = []

    for account in accounts:
        if account.get("enabled") is False or account.get("banStatus", "ACTIVE") != "ACTIVE":
            continue

        account_label = account.get("email") or account.get("id") or "Unknown account"

        try:
            provider_cls = ProviderFactory.get_provider(account.get("provider", "kiro"))
            live_models = await provider_cls.fetch_available_models(account)
            
            if not live_models:
                continue
                
            # Tag models with provider
            for m in live_models:
                m["provider"] = account.get("provider", "kiro")

            all_live_models.extend(live_models)
            logger.info(f"Sync models success: {account_label} | models={len(live_models)}")
        except Exception as exc:
            last_error = str(exc)
            sync_failures.append(f"{account_label} | {last_error}")
            continue

    if all_live_models:
        # Deduplicate models by ID
        unique_live_models = {m.get("modelId") or m.get("id") or m.get("targetModelId"): m for m in all_live_models if (m.get("modelId") or m.get("id") or m.get("targetModelId"))}
        merged_live_models = merge_live_models(models, list(unique_live_models.values()))
        models.clear()
        models.extend(merged_live_models)
        save_models(models)

    if sync_failures:
        logger.warning("Sync models account failures:")
        for failure in sync_failures:
            logger.warning(f"- {failure}")
    if last_error:
        logger.error(f"Sync models failed: {last_error}")
        
    return merge_catalog_models(models, custom_models)

def openai_model_list_payload():
    active_models = [m for m in merge_catalog_models(models, custom_models) if m.get("active", True)]
    
    data = []
    for m in active_models:
        model_id = m["id"]
        supports_image = "minimax" not in model_id.lower() and "glm" not in model_id.lower()
        if m.get("isVision") is not None:
            supports_image = m["isVision"]
            
        modalities = ["text", "image"] if supports_image else ["text"]
        
        caps = {
            "image": supports_image,
            "image_vision": supports_image,
            "vision": supports_image
        }

        data.append({
            "id": model_id,
            "object": "model",
            "created": 1729600000,
            "owned_by": m.get("provider", "anthropic" if "claude" in model_id else "kiro-proxy"),
            "supports_image": supports_image,
            "input_modalities": modalities,
            "modalities": {
                "input": modalities,
                "output": ["text"]
            },
            "capabilities": caps,
            "info": {
                "meta": {
                    "capabilities": {
                        "image_vision": supports_image,
                        "vision": supports_image
                    }
                }
            }
        })

    return {
        "object": "list",
        "data": data
    }

async def get_valid_aws_models():
    try:
        accounts = load_accounts()
        for account in accounts:
            if account.get("provider", "kiro") == "kiro" and account.get("enabled") is not False:
                live_models = await KiroProvider.fetch_available_models(account)
                if live_models:
                    base_models = [
                        m.get("modelId") or m.get("id") or m.get("targetModelId")
                        for m in live_models
                        if m.get("modelId") or m.get("id") or m.get("targetModelId")
                    ]
                    thinking_models = [m + "-thinking" for m in base_models]
                    return base_models + thinking_models
    except Exception as e:
        logger.warning(f"Failed to validate model against AWS CodeWhisperer API: {e}")
    return None

def find_model_by_request_model(model_id: str):
    if not model_id:
        return None
    return next((
        model for model in merge_catalog_models(models, custom_models)
        if model.get("id") == model_id and model.get("active", True)
    ), None)
