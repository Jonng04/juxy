from core.database import load_table, save_table

DEFAULT_SETTINGS = {
    # Server
    "port": 8000,
    "host": "0.0.0.0",

    # Proxy / request
    "proxyURL": "",
    "requestTimeout": 60,
    "maxRetries": 3,

    # Logs
    "logMaxEntries": 1000,
    "logRetentionDays": 7,

    # Dashboard / background jobs
    "autoRefreshInterval": 20,
    "autoCheckIntervalMinutes": 15,

    # Codex usage refresh
    "codexUsageRefreshEnabled": True,
    "codexUsageRefreshIntervalSeconds": 60,
    "codexUsageFetchTimeoutSeconds": 10,
    "codexUsageFetchMaxRetries": 2,

    # Routing / usage policy
    "allowOverUsage": False,
    "preferredKiroEndpoint": "auto",
    "endpointFallbackEnabled": True,

    # Thinking mode
    "thinkingSuffix": "-thinking",
    "thinkingOutputFormat": "tagged",

    # Security
    "requireApiKey": True,
}


def load_settings() -> dict:
    rows = load_table("settings")
    if rows:
        # Loại bỏ trường 'id' khỏi dict trả về để đồng nhất
        saved = dict(rows[0])
        saved.pop("id", None)
        return {**DEFAULT_SETTINGS, **saved}
    return dict(DEFAULT_SETTINGS)

def save_settings(current_settings: dict):
    # Lưu kèm ID "global" để định danh bản ghi trong bảng settings
    save_table("settings", [{"id": "global", **current_settings}])


settings = load_settings()
