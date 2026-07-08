from fastapi import APIRouter, Request, HTTPException
from fastapi.responses import JSONResponse

from core.models_db import models, custom_models, save_models, save_custom_models, merge_catalog_models, normalize_custom_model
from services.model_catalog_service import sync_kiro_models_from_live_catalog, openai_model_list_payload, get_valid_aws_models
from services.model_test_service import test_model_connectivity

router = APIRouter()


@router.get("/v1/models")
async def get_models(request: Request):
    await sync_kiro_models_from_live_catalog()
    return openai_model_list_payload()


@router.get("/models")
async def get_models_alias(request: Request):
    await sync_kiro_models_from_live_catalog()
    return openai_model_list_payload()


@router.get("/api/models")
async def get_api_models():
    synced_models = await sync_kiro_models_from_live_catalog()
    return {"success": True, "models": synced_models}


@router.post("/api/models")
async def add_or_update_model(request: Request):
    try:
        data = await request.json()
        model_id = (data.get("id") or "").strip()
        display_name = (data.get("displayName") or "").strip()
        provider = data.get("provider", "kiro")
        target_model_id = (data.get("targetModelId") or "").strip()
        context_window = data.get("contextWindow", 200000)
        active = data.get("active", True)
        source = data.get("source", "custom")

        if not model_id or not display_name or not target_model_id:
            raise HTTPException(status_code=400, detail="Missing required fields")

        if provider == "kiro":
            valid_models = await get_valid_aws_models()
            if valid_models is not None and target_model_id not in valid_models:
                return JSONResponse(
                    status_code=400,
                    content={"success": False, "error": f"Model '{target_model_id}' không tồn tại trong danh sách model Kiro lấy từ API. Hãy đồng bộ model rồi chọn target từ danh sách."}
                )

        model_payload = {
            "id": model_id,
            "displayName": display_name,
            "provider": provider,
            "targetModelId": target_model_id,
            "contextWindow": context_window,
            "active": active,
            "source": source,
        }

        if source == "custom":
            normalized = normalize_custom_model(model_payload)
            existing_index = next((i for i, m in enumerate(custom_models) if m["id"] == model_id), None)
            if existing_index is not None:
                custom_models[existing_index] = normalized
            else:
                custom_models.append(normalized)
            save_custom_models(custom_models)
        else:
            existing = next((m for m in models if m["id"] == model_id), None)
            if existing:
                existing.update(model_payload)
            else:
                models.append({**model_payload, "source": "live"})
            save_models(models)

        return {"success": True}
    except HTTPException:
        raise
    except Exception as e:
        return JSONResponse(status_code=500, content={"success": False, "error": str(e)})


@router.delete("/api/models/{model_id}")
async def delete_model(model_id: str):
    for i, m in enumerate(custom_models):
        if m["id"] == model_id:
            custom_models.pop(i)
            save_custom_models(custom_models)
            return {"success": True}

    for i, m in enumerate(models):
        if m["id"] == model_id:
            models.pop(i)
            save_models(models)
            return {"success": True}
    raise HTTPException(status_code=404, detail="Model not found")


@router.post("/api/models/{model_id}/toggle")
async def toggle_model(model_id: str):
    existing = next((m for m in custom_models if m["id"] == model_id), None)
    target_store = custom_models
    saver = save_custom_models

    if not existing:
        existing = next((m for m in models if m["id"] == model_id), None)
        target_store = models
        saver = save_models

    if not existing:
        raise HTTPException(status_code=404, detail="Model not found")

    existing["active"] = not existing.get("active", True)
    saver(target_store)
    return {"success": True, "active": existing["active"]}


@router.post("/api/models/reset")
async def reset_models():
    models.clear()
    save_models(models)
    synced_models = await sync_kiro_models_from_live_catalog()
    return {"success": True, "models": synced_models}


@router.post("/api/models/sync")
async def sync_models():
    synced_models = await sync_kiro_models_from_live_catalog()
    return {"success": True, "models": synced_models}


@router.post("/api/models/test")
async def test_model_endpoint(request: Request):
    try:
        data = await request.json()
        provider = data.get("provider", "kiro")
        target_model_id = (data.get("targetModelId") or "").strip()
        return await test_model_connectivity(provider, target_model_id)
    except Exception as e:
        return {"success": False, "error": str(e)}
