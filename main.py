import time
import os
from dotenv import load_dotenv

load_dotenv()

from fastapi import FastAPI

from core.database import START_TIME
from core.app_config import configure_cors
from core.admin_auth import register_admin_auth
from core.startup import register_startup_tasks
from routes.router_registry import register_routes
import json

app = FastAPI()  # Headless API Proxy & Pool Manager on Port 5000


def get_app_version():
    try:
        with open("version.json", "r", encoding="utf-8") as f:
            return json.load(f).get("version", "1.0.0")
    except Exception:
        return "1.0.0"


CORS_ORIGINS = configure_cors(app)

register_admin_auth(app, CORS_ORIGINS)

# Include all modular routers on port 5000
register_routes(app)

register_startup_tasks(app)

@app.get("/v1")
@app.get("/v1/")
async def get_v1_status():
    uptime = int(time.time() - START_TIME)
    return {
        "status": "ok",
        "uptime": uptime,
        "version": get_app_version()
    }

@app.get("/")
async def root_proxy_info():
    uptime = int(time.time() - START_TIME)
    return {
        "status": "ok",
        "uptime": uptime,
        "version": get_app_version(),
    }

if __name__ == "__main__":
    import uvicorn
    print("\n🚀 Kiro Pool Proxy API đang chạy tại http://localhost:5000")
    print("→ API Proxy: http://localhost:5000/v1")
    print("→ Proxy: export ANTHROPIC_BASE_URL=http://localhost:5000")
    uvicorn.run("main:app", host="0.0.0.0", port=5000, reload=os.getenv("ENV", "development") != "production")
