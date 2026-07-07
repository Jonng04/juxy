import asyncio

from core.database import load_accounts
from core.proxy_manager import migrate_proxy_providers, sync_due_rotations
from core.settings import settings
from routes.accounts import check_account_credit


async def auto_check_accounts_loop():
    # Wait a few seconds on startup before first check
    await asyncio.sleep(5)
    while True:
        try:
            interval = settings.get("autoCheckIntervalMinutes", 15)
            if interval > 0:
                print(f"[AutoCheck] Bắt đầu tự động kiểm tra tài khoản (chu kỳ {interval} phút)...")
                # Fetch accounts from database instead of using memory copy
                accounts = load_accounts()
                for account in accounts:
                    if account.get("provider") == "codex":
                        continue
                    if account.get("enabled") is not False:
                        account_id = account.get("id")
                        if account_id:
                            try:
                                await check_account_credit(account_id)
                            except Exception as e:
                                print(f"[AutoCheck] Lỗi kiểm tra tài khoản {account.get('email')}: {e}")
                print("[AutoCheck] Hoàn thành tự động kiểm tra tài khoản.")
            else:
                # Sleep default time if disabled
                interval = 15
        except Exception as e:
            print(f"[AutoCheck] Lỗi trong vòng lặp kiểm tra: {e}")
            interval = 15
        await asyncio.sleep(interval * 60)


async def codex_usage_refresh_loop():
    # Similar to codex-lb: refresh one Codex account per slice in round-robin.
    await asyncio.sleep(8)
    next_index = 0
    while True:
        interval_seconds = 60
        try:
            enabled = settings.get("codexUsageRefreshEnabled", True)
            interval_seconds = int(settings.get("codexUsageRefreshIntervalSeconds", 60) or 60)
            if enabled and interval_seconds > 0:
                accounts = [
                    account for account in load_accounts()
                    if account.get("provider") == "codex"
                    and account.get("enabled") is not False
                    and account.get("banStatus", "ACTIVE") == "ACTIVE"
                ]
                if accounts:
                    next_index %= len(accounts)
                    account = accounts[next_index]
                    next_index = (next_index + 1) % len(accounts)
                    account_id = account.get("id")
                    if account_id:
                        try:
                            print(f"[CodexUsageRefresh] Kiểm tra quota Codex: {account.get('email') or account_id}")
                            result = await check_account_credit(account_id)
                            if isinstance(result, dict) and not result.get("success", False):
                                print(f"[CodexUsageRefresh] Lỗi quota {account.get('email') or account_id}: {result.get('error')}")
                        except Exception as e:
                            print(f"[CodexUsageRefresh] Lỗi quota {account.get('email') or account_id}: {e}")
            else:
                interval_seconds = 60
        except Exception as e:
            print(f"[CodexUsageRefresh] Lỗi vòng lặp quota: {e}")
            interval_seconds = 60
        await asyncio.sleep(max(5, interval_seconds))


async def proxy_rotation_loop():
    await asyncio.sleep(10)
    while True:
        try:
            rotated = await sync_due_rotations()
            if rotated:
                print(f"[ProxyRotate] Đồng bộ xoay proxy: {rotated} provider")
        except Exception as e:
            print(f"[ProxyRotate] Lỗi đồng bộ proxy provider: {e}")
        await asyncio.sleep(30)


def register_startup_tasks(app):
    @app.on_event("startup")
    async def startup_event():
        migrate_proxy_providers()
        asyncio.create_task(auto_check_accounts_loop())
        asyncio.create_task(codex_usage_refresh_loop())
        asyncio.create_task(proxy_rotation_loop())
