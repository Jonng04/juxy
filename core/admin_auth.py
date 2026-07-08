import os
import secrets

from fastapi import Request
from fastapi.responses import JSONResponse


def get_or_create_admin_credentials() -> tuple[str, str]:
    admin_password = os.getenv("ADMIN_PASSWORD")
    if not admin_password:
        admin_password = secrets.token_urlsafe(8)  # Random 11 chars
        with open(".env", "a", encoding="utf-8") as env_file:
            env_file.write(f"\n# Mật khẩu Admin\nADMIN_PASSWORD={admin_password}\n")
        os.environ["ADMIN_PASSWORD"] = admin_password
        print(f"\n======================================================\n⚠️  HỆ THỐNG ĐÃ TỰ ĐỘNG TẠO MẬT KHẨU ADMIN MỚI!\n👉 Mật khẩu của bạn là: {admin_password}\n👉 (Đã được lưu vào file .env)\n======================================================\n")

    admin_token = os.getenv("ADMIN_TOKEN")
    if not admin_token:
        admin_token = secrets.token_urlsafe(32)
        with open(".env", "a", encoding="utf-8") as env_file:
            env_file.write(f"\n# Admin API Session Token\nADMIN_TOKEN={admin_token}\n")
        os.environ["ADMIN_TOKEN"] = admin_token

    return admin_password, admin_token


def is_public_path(path: str, method: str) -> bool:
    return (
        path.startswith("/v1")
        or path.startswith("/auth/")
        or path.startswith("/codex/oauth/")
        or path.startswith("/antigravity/oauth/")
        or path == "/api/admin/login"
        or path == "/api/public/check-key"
        or path == "/check"
        or path == "/documents"
        or path == "/"
        or method == "OPTIONS"
    )


def register_admin_auth(app, cors_origins: list[str]):
    admin_password, admin_token = get_or_create_admin_credentials()

    @app.post("/api/admin/login")
    async def admin_login(request: Request):
        data = await request.json()
        pwd = data.get("password", "")
        if pwd == admin_password:
            return {"success": True, "token": admin_token}
        return JSONResponse(status_code=401, content={"success": False, "error": "Sai mật khẩu"})

    @app.middleware("http")
    async def admin_auth_middleware(request: Request, call_next):
        path = request.url.path

        # Các endpoint public được đi thẳng
        if is_public_path(path, request.method):
            return await call_next(request)

        # Check Admin Token
        token = request.headers.get("x-admin-token")
        if token != admin_token:
            return JSONResponse(
                status_code=401,
                content={"success": False, "error": "Unauthorized. Vui lòng đăng nhập."},
                headers={
                    "Access-Control-Allow-Origin": request.headers.get("origin", "") if request.headers.get("origin") in cors_origins else cors_origins[0],
                    "Access-Control-Allow-Credentials": "true",
                },
            )

        return await call_next(request)
