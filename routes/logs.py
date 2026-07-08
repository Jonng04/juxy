import datetime
from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from core.database import load_usage_stats, save_usage_stats
from core.settings import settings, save_settings
from services.telegram_notification_service import send_telegram_notification

router = APIRouter()

MAX_LOGS = 2000


@router.get("/api/logs")
async def get_logs(
    status: str = None,
    account: str = None,
    model: str = None,
    limit: int = 500,
):
    # Đọc từ DB mỗi request
    all_stats = load_usage_stats()
    logs = list(all_stats)  # already ordered newest first from DB query
    if status:
        logs = [l for l in logs if l.get("status") == status]
    if account:
        logs = [l for l in logs if account.lower() in (l.get("account") or "").lower()]
    if model:
        logs = [l for l in logs if model.lower() in (l.get("model") or "").lower()]
    return {
        "success": True,
        "logs": logs[:limit],
        "total": len(all_stats),  # full DB count
    }


@router.delete("/api/logs")
async def clear_logs():
    from core.database import clear_usage_stats
    clear_usage_stats()
    return {"success": True}


@router.get("/api/settings")
async def get_settings():
    return {"success": True, "settings": settings}


@router.put("/api/settings")
async def update_settings(req: Request):
    data = await req.json()
    allowed = {
        "autoCheckIntervalMinutes",
        "codexUsageRefreshEnabled", "codexUsageRefreshIntervalSeconds",
        "codexUsageFetchTimeoutSeconds", "codexUsageFetchMaxRetries",
        "requireApiKey",
        "telegramNotificationsEnabled", "telegramBotToken", "telegramChatId",
        "telegramNotifyErrors", "telegramNotifyQuota",
    }
    for key in allowed:
        if key in data:
            settings[key] = data[key]
    save_settings(settings)
    return {"success": True, "settings": settings}


@router.post("/api/settings/telegram/test")
async def test_telegram_settings():
    ok, msg = await send_telegram_notification(
        "<b>Kiro Pool</b>\nThông báo Telegram đã được cấu hình thành công.",
        force=True,
    )
    status_code = 200 if ok else 400
    return JSONResponse(status_code=status_code, content={"success": ok, "message": msg, "error": None if ok else msg})
