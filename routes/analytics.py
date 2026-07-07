from fastapi import APIRouter, Query
from core.database import load_usage_stats
from datetime import datetime, timedelta, timezone

router = APIRouter()

@router.get("/api/stats/analytics")
async def get_analytics(time_range: str = Query("24h", alias="range")):
    now = datetime.now(timezone.utc)
    
    if time_range == "7d":
        days_count = 7
        is_daily = True
    elif time_range == "30d":
        days_count = 30
        is_daily = True
    else:
        days_count = 1
        is_daily = False

    cutoff_time = now - timedelta(days=days_count)
    
    # Load from DB mỗi request
    all_logs = load_usage_stats()

    buckets = {}
    if is_daily:
        # Generate daily buckets
        for i in range(days_count):
            d = now - timedelta(days=i)
            key = d.strftime("%Y-%m-%dT00:00:00Z")
            buckets[key] = {
                "time": key,
                "requests": 0,
                "success": 0,
                "error": 0,
                "latency_sum": 0.0,
            }
    else:
        # Generate hourly buckets for 24h
        for i in range(24):
            h = now - timedelta(hours=i)
            key = h.strftime("%Y-%m-%dT%H:00:00Z")
            buckets[key] = {
                "time": key,
                "requests": 0,
                "success": 0,
                "error": 0,
                "latency_sum": 0.0,
            }

    provider_counts = {}
    model_counts = {}

    for log in all_logs:
        log_time_str = log.get("time")
        if not log_time_str:
            continue
        try:
            log_time = datetime.fromisoformat(log_time_str)
            if log_time.tzinfo is None:
                log_time = log_time.replace(tzinfo=timezone.utc)
        except Exception:
            continue
            
        if log_time >= cutoff_time:
            # Aggregate Providers and Models
            provider = log.get("provider") or "kiro"
            model = log.get("model") or "unknown"
            
            provider_counts[provider] = provider_counts.get(provider, 0) + 1
            model_counts[model] = model_counts.get(model, 0) + 1

            # Format to daily or hourly key
            bucket_key = log_time.strftime("%Y-%m-%dT00:00:00Z") if is_daily else log_time.strftime("%Y-%m-%dT%H:00:00Z")
            
            if bucket_key in buckets:
                buckets[bucket_key]["requests"] += 1
                if log.get("status") == "success":
                    buckets[bucket_key]["success"] += 1
                else:
                    buckets[bucket_key]["error"] += 1
                
                duration = log.get("duration", 0) or 0
                buckets[bucket_key]["latency_sum"] += duration

    # Sort buckets chronologically
    sorted_keys = sorted(buckets.keys())
    result = []
    for k in sorted_keys:
        b = buckets[k]
        reqs = b["requests"]
        avg_latency = b["latency_sum"] / reqs if reqs > 0 else 0.0
        result.append({
            "time": b["time"],
            "requests": reqs,
            "success": b["success"],
            "error": b["error"],
            "latency": int(avg_latency)
        })

    provider_dist = [{"name": k, "value": v} for k, v in provider_counts.items()]
    model_dist = [{"name": k, "value": v} for k, v in sorted(model_counts.items(), key=lambda item: item[1], reverse=True)[:10]]

    return {
        "success": True,
        "data": result,
        "providerDistribution": provider_dist,
        "modelDistribution": model_dist,
        "range": time_range
    }
