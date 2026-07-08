from core.database import load_table, save_table

DEFAULT_SETTINGS = {
    # Background jobs
    "autoCheckIntervalMinutes": 15,

    # Codex usage refresh
    "codexUsageRefreshEnabled": True,
    "codexUsageRefreshIntervalSeconds": 60,
    "codexUsageFetchTimeoutSeconds": 10,
    "codexUsageFetchMaxRetries": 2,

    # Security
    "requireApiKey": True,

    # Telegram notifications
    "telegramNotificationsEnabled": False,
    "telegramBotToken": "",
    "telegramChatId": "",
    "telegramNotifyErrors": True,
    "telegramNotifyQuota": True,
}


def load_settings() -> dict:
    rows = load_table("settings")
    if rows:
        saved = dict(rows[0])
        saved.pop("id", None)
        cleaned = {key: saved[key] for key in DEFAULT_SETTINGS if key in saved}
        return {**DEFAULT_SETTINGS, **cleaned}
    return dict(DEFAULT_SETTINGS)

def save_settings(current_settings: dict):
    cleaned = {key: current_settings.get(key, default) for key, default in DEFAULT_SETTINGS.items()}
    save_table("settings", [{"id": "global", **cleaned}])


settings = load_settings()
