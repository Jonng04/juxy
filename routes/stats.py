import json
import time

from fastapi import APIRouter, Request

from core.database import START_TIME, get_db, load_accounts, usage_stats

router = APIRouter()


@router.get("/api/stats")
async def get_api_stats():
    return {"success": True, "stats": usage_stats[-100:], "total": len(usage_stats)}


@router.get("/v1/stats")
async def get_v1_stats(request: Request):
    try:
        with open("version.json", "r", encoding="utf-8") as f:
            version = json.load(f).get("version", "1.1.2")
    except Exception:
        version = "1.1.2"

    accounts = load_accounts()
    total_accounts = len(accounts)
    available = sum(1 for a in accounts if a.get("enabled", True) and a.get("banStatus", "ACTIVE") == "ACTIVE")
    total_credits = sum(a.get("totalCredits", 0.0) for a in accounts)
    acc_tokens = sum(a.get("totalTokens", 0) for a in accounts)

    # Đọc thẳng từ DB để lấy toàn bộ lịch sử, không bị giới hạn bởi memory cap
    try:
        conn = get_db()
        c = conn.cursor()
        c.execute("SELECT data FROM usage_stats")
        db_rows = [json.loads(r[0]) for r in c.fetchall()]
        conn.close()
    except Exception:
        db_rows = list(usage_stats)

    log_total = len(db_rows)
    log_success = sum(1 for r in db_rows if r.get("status") == "success")
    log_failed = sum(1 for r in db_rows if r.get("status") not in ("success", None, ""))
    log_tokens = sum(int(r.get("tokens") or 0) for r in db_rows)

    provider_stats = {}
    for row in db_rows:
        provider = row.get("accountProvider") or row.get("provider") or "kiro"
        item = provider_stats.setdefault(provider, {
            "provider": provider,
            "requests": 0,
            "successRequests": 0,
            "failedRequests": 0,
            "totalTokens": 0,
        })
        item["requests"] += 1
        if row.get("status") == "success":
            item["successRequests"] += 1
        elif row.get("status") not in (None, ""):
            item["failedRequests"] += 1
        item["totalTokens"] += int(row.get("tokens") or 0)

    account_counts = {}
    for account in accounts:
        provider = account.get("provider") or "kiro"
        item = account_counts.setdefault(provider, {"total": 0, "enabled": 0})
        item["total"] += 1
        if account.get("enabled", True) and not account.get("banned") and account.get("banStatus", "ACTIVE") == "ACTIVE":
            item["enabled"] += 1

    for provider, counts in account_counts.items():
        item = provider_stats.setdefault(provider, {
            "provider": provider,
            "requests": 0,
            "successRequests": 0,
            "failedRequests": 0,
            "totalTokens": 0,
        })
        item["accounts"] = counts["total"]
        item["activeAccounts"] = counts["enabled"]

    provider_stats_list = list(provider_stats.values())
    # Fallback sang account counters nếu DB rỗng (chưa có log nào)
    if log_total == 0:
        acc_success = sum(a.get("requestCount", 0) for a in accounts)
        acc_failed = sum(a.get("failedRequests", 0) for a in accounts)
        total_requests = acc_success + acc_failed
        success_requests = acc_success
        failed_requests = acc_failed
        total_tokens = acc_tokens
    else:
        total_requests = log_total
        success_requests = log_success
        failed_requests = log_failed
        # Lấy max để bao gồm cả tokens ghi qua update_account_usage
        total_tokens = max(log_tokens, acc_tokens)

    return {
        "accounts": total_accounts,
        "available": available,
        "failedRequests": failed_requests,
        "status": "ok",
        "successRequests": success_requests,
        "totalCredits": total_credits,
        "totalRequests": total_requests,
        "totalTokens": total_tokens,
        "providerStats": provider_stats_list,
        "uptime": int(time.time() - START_TIME),
        "version": version,
    }
