from routes import (
    accounts,
    analytics,
    antigravity_oauth,
    api_keys,
    auth,
    codex_oauth,
    kiro_oauth,
    logs,
    models,
    proxy,
    proxy_providers,
    public,
    stats,
    system_update,
)


def register_routes(app):
    """Register all API routers.

    Specific routes must be registered before proxy.router because proxy has the
    /v1/{path:path} catch-all route.
    """
    app.include_router(auth.router)
    app.include_router(accounts.router)
    app.include_router(api_keys.router)
    app.include_router(models.router)
    app.include_router(stats.router)
    app.include_router(system_update.router)
    app.include_router(proxy.router)
    app.include_router(logs.router)
    app.include_router(analytics.router)
    app.include_router(proxy_providers.router)
    app.include_router(public.router)
    app.include_router(codex_oauth.router)
    app.include_router(antigravity_oauth.router)
    app.include_router(kiro_oauth.router)
