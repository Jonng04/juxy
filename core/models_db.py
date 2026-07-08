import datetime

from core.database import get_db, db_lock, load_table, save_table


def normalize_live_model(model: dict) -> dict | None:
    model_id = model.get("modelId") or model.get("id")
    if not model_id:
        return None

    token_limits = model.get("tokenLimits") or {}
    context_window = token_limits.get("maxInputTokens") or model.get("contextWindow") or 200000
    display_name = model.get("modelName") or model.get("displayName") or model_id

    return {
        "id": model_id,
        "displayName": display_name,
        "provider": model.get("provider", "kiro"),
        "targetModelId": model_id,
        "contextWindow": context_window,
        "active": True,
        "source": "live",
    }


def normalize_custom_model(model: dict) -> dict | None:
    model_id = (model.get("id") or "").strip()
    target_model_id = (model.get("targetModelId") or model_id).strip()
    if not model_id or not target_model_id:
        return None

    return {
        "id": model_id,
        "displayName": (model.get("displayName") or model_id).strip(),
        "provider": model.get("provider", "kiro"),
        "targetModelId": target_model_id,
        "contextWindow": model.get("contextWindow", 200000),
        "active": model.get("active", True),
        "source": "custom",
        "verifiedAt": model.get("verifiedAt") or datetime.datetime.now(datetime.timezone.utc).isoformat(),
    }


def load_custom_models():
    rows = load_table("custom_models")
    return [row for row in (normalize_custom_model(item) for item in rows) if row]

def save_custom_models(models_list):
    normalized = [row for row in (normalize_custom_model(item) for item in models_list) if row]
    save_table("custom_models", normalized)


def merge_catalog_models(live_models: list, custom_models: list) -> list:
    merged = []
    seen_ids = set()

    # Custom routes must win so public aliases can override live model IDs.
    for model in custom_models:
        model_id = model.get("id")
        if not model_id or model_id in seen_ids:
            continue
        seen_ids.add(model_id)
        merged.append(model)

    for model in live_models:
        model_id = model.get("id")
        if not model_id or model_id in seen_ids:
            continue
        seen_ids.add(model_id)
        merged.append(model)

    return merged


def merge_live_models(existing_models: list, live_models: list) -> list:
    existing_by_id = {model["id"]: model for model in existing_models if model.get("id")}
    merged = []

    for live_model in live_models:
        normalized = normalize_live_model(live_model)
        if not normalized:
            continue

        existing = existing_by_id.get(normalized["id"])
        if existing:
            normalized["active"] = existing.get("active", True)
            normalized["source"] = "live"
        merged.append(normalized)

    return merged


def load_models():
    rows = load_table("models")
    return [
        {**row, "source": row.get("source", "live")}
        for row in rows
    ]

def save_models(models_list):
    save_table("models", models_list)


models = load_models()
custom_models = load_custom_models()
