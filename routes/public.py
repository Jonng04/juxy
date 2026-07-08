from fastapi import APIRouter, Request, HTTPException
from fastapi.responses import JSONResponse, HTMLResponse
from core.database import load_api_keys, load_usage_stats
import os

router = APIRouter()

@router.get("/check")
async def get_check_page():
    # Read templates/check.html
    template_path = os.path.join("templates", "check.html")
    if not os.path.exists(template_path):
        return HTMLResponse("<h1>404 - Template not found</h1>", status_code=404)
    with open(template_path, "r", encoding="utf-8") as f:
        html_content = f.read()
    return HTMLResponse(content=html_content, status_code=200)

@router.get("/documents")
async def get_documents_page():
    # Read templates/documents.html
    template_path = os.path.join("templates", "documents.html")
    if not os.path.exists(template_path):
        return HTMLResponse("<h1>404 - Template not found</h1>", status_code=404)
    with open(template_path, "r", encoding="utf-8") as f:
        html_content = f.read()
    return HTMLResponse(content=html_content, status_code=200)

@router.post("/api/public/check-key")
async def check_key(req: Request):
    try:
        data = await req.json()
        token = (data.get("token") or "").strip()
        if not token:
            return JSONResponse(status_code=400, content={"success": False, "error": "Vui lòng nhập API Key."})
        
        # Find the key
        api_keys = load_api_keys()
        key_obj = next((k for k in api_keys if k.get("token") == token), None)
        if not key_obj:
            return JSONResponse(status_code=404, content={"success": False, "error": "API Key không tồn tại hoặc đã bị xóa."})
        
        # We need to find logs for this user (userId == key_obj["name"])
        user_id = key_obj.get("name")
        
        # Filter usage_stats
        # usage_stats is already ordered by recent first in memory
        usage_stats = load_usage_stats()
        logs = []
        models_stats = {}
        total_requests = 0
        total_input_tokens = 0
        total_output_tokens = 0
        
        matched_logs = []
        for log in usage_stats:
            if log.get("userId") == user_id:
                total_requests += 1
                
                model = log.get("model", "unknown")
                status = log.get("status", "")
                inp = log.get("tokens", 0)
                if isinstance(inp, dict):
                    inp = inp.get("input", 0)
                out = log.get("output_tokens", 0) # if available in future
                
                total_input_tokens += inp
                total_output_tokens += out
                
                if model not in models_stats:
                    models_stats[model] = {
                        "requests": 0,
                        "failures": 0,
                        "input_tokens": 0,
                        "output_tokens": 0
                    }
                
                models_stats[model]["requests"] += 1
                if status == "error":
                    models_stats[model]["failures"] += 1
                models_stats[model]["input_tokens"] += inp
                models_stats[model]["output_tokens"] += out
                
                matched_logs.append({
                    "timestamp": log.get("time", ""),
                    "model": model,
                    "status": status,
                    "duration": log.get("duration", 0),
                    "input": inp,
                    "output": out,
                    "ip": log.get("ip", ""),
                    "error": log.get("error", "") if status == "error" else ""
                })

        matched_logs.sort(key=lambda item: item.get("timestamp") or "", reverse=True)
        logs = matched_logs[:200]
        
        # Format for response
        stats_list = []
        for model, stats in models_stats.items():
            stats_list.append({
                "model": model,
                "requests": stats["requests"],
                "failures": stats["failures"],
                "input_tokens": stats["input_tokens"],
                "output_tokens": stats["output_tokens"]
            })
            
        # Sort stats by requests desc
        stats_list.sort(key=lambda x: x["requests"], reverse=True)
        
        return JSONResponse(content={
            "success": True,
            "key": {
                "name": key_obj.get("name"),
                "active": key_obj.get("active", True),
                "credits": key_obj.get("credits", 0),
                "createdAt": key_obj.get("createdAt", ""),
                "total_requests": total_requests,
                "total_input_tokens": total_input_tokens,
                "total_output_tokens": total_output_tokens,
                "limitTokens": key_obj.get("limitTokens"),
                "limitRequests": key_obj.get("limitRequests"),
                "expiresAt": key_obj.get("expiresAt"),
            },
            "models_stats": stats_list,
            "logs": logs
        })
        
    except Exception as e:
        return JSONResponse(status_code=500, content={"success": False, "error": str(e)})
