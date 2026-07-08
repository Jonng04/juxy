import httpx

from core.env import get_required_bool_env
from core.settings import settings


async def send_telegram_notification(text: str, force: bool = False) -> tuple[bool, str]:
    if not force and not settings.get("telegramNotificationsEnabled", False):
        return False, "Telegram notifications are disabled"

    bot_token = (settings.get("telegramBotToken") or "").strip()
    chat_id = (settings.get("telegramChatId") or "").strip()
    if not bot_token or not chat_id:
        return False, "Thiếu Bot Token hoặc Chat ID"

    url = f"https://api.telegram.org/bot{bot_token}/sendMessage"
    payload = {
        "chat_id": chat_id,
        "text": text,
        "parse_mode": "HTML",
        "disable_web_page_preview": True,
    }

    async with httpx.AsyncClient(timeout=15, verify=get_required_bool_env("SSL_VERIFY")) as client:
        resp = await client.post(url, json=payload)

    if resp.status_code != 200:
        return False, f"Telegram API lỗi ({resp.status_code}): {resp.text[:300]}"

    return True, "Đã gửi thông báo Telegram"


async def notify_error(title: str, detail: str) -> None:
    if not settings.get("telegramNotifyErrors", True):
        return
    text = f"<b>{title}</b>\n<pre>{detail[:3000]}</pre>"
    await send_telegram_notification(text)


async def notify_quota(title: str, detail: str) -> None:
    if not settings.get("telegramNotifyQuota", True):
        return
    text = f"<b>{title}</b>\n<pre>{detail[:3000]}</pre>"
    await send_telegram_notification(text)
