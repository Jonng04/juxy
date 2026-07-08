import json
import os
import subprocess
import time
from pathlib import Path
from urllib.request import urlopen

from fastapi import APIRouter, BackgroundTasks, HTTPException

router = APIRouter(prefix="/api/system", tags=["system"])

ROOT_DIR = Path(__file__).resolve().parents[1]
VERSION_FILE = ROOT_DIR / "version.json"
DATA_DIR = ROOT_DIR / "data"
UPDATE_LOG = DATA_DIR / "update.log"
UPDATE_LOCK = DATA_DIR / "update.lock"
UPDATE_SCRIPT = ROOT_DIR / "scripts" / "update.sh"
REMOTE_VERSION_URL = os.getenv(
    "REMOTE_VERSION_URL",
    "https://raw.githubusercontent.com/Jonng04/juxy/main/version.json",
)


def _read_json(path: Path) -> dict:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return {}


def _fetch_remote_version() -> dict:
    with urlopen(REMOTE_VERSION_URL, timeout=10) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _version_tuple(version: str) -> tuple[int, ...]:
    parts = []
    for part in str(version or "0").split("."):
        digits = "".join(ch for ch in part if ch.isdigit())
        parts.append(int(digits or 0))
    return tuple(parts)


def _run_update_script() -> None:
    DATA_DIR.mkdir(exist_ok=True)
    with UPDATE_LOG.open("a", encoding="utf-8") as log:
        log.write(f"\n==> Update API started at {time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())}\n")
        log.flush()
        try:
            subprocess.run(
                ["bash", str(UPDATE_SCRIPT)],
                cwd=str(ROOT_DIR),
                stdout=log,
                stderr=subprocess.STDOUT,
                text=True,
                check=False,
            )
        except Exception as exc:
            log.write(f"Update failed to start: {exc}\n")


@router.get("/version")
async def get_system_version():
    local = _read_json(VERSION_FILE)
    current = local.get("version", "0.0.0")
    try:
        remote = _fetch_remote_version()
        latest = remote.get("version", current)
        return {
            "success": True,
            "current": current,
            "latest": latest,
            "hasUpdate": _version_tuple(latest) > _version_tuple(current),
            "local": local,
            "remote": remote,
            "remoteUrl": REMOTE_VERSION_URL,
        }
    except Exception as exc:
        return {
            "success": False,
            "current": current,
            "latest": current,
            "hasUpdate": False,
            "local": local,
            "remote": None,
            "remoteUrl": REMOTE_VERSION_URL,
            "error": str(exc),
        }


@router.post("/update")
async def start_system_update(background_tasks: BackgroundTasks):
    if not UPDATE_SCRIPT.exists():
        raise HTTPException(status_code=500, detail="Không tìm thấy scripts/update.sh")
    if UPDATE_LOCK.exists():
        raise HTTPException(status_code=409, detail="Update đang chạy")

    local = _read_json(VERSION_FILE)
    current = local.get("version", "0.0.0")
    try:
        remote = _fetch_remote_version()
        latest = remote.get("version", current)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Không kiểm tra được phiên bản mới nhất: {exc}") from exc

    if _version_tuple(latest) <= _version_tuple(current):
        raise HTTPException(status_code=409, detail=f"Đang là phiên bản mới nhất ({current})")

    background_tasks.add_task(_run_update_script)
    return {"success": True, "message": "Update started", "current": current, "latest": latest}


@router.get("/update/log")
async def get_system_update_log(lines: int = 200):
    if not UPDATE_LOG.exists():
        return {"success": True, "log": ""}
    content = UPDATE_LOG.read_text(encoding="utf-8", errors="replace").splitlines()
    return {"success": True, "log": "\n".join(content[-max(20, min(lines, 1000)):])}
