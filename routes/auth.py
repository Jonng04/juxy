import uuid
import datetime
import httpx
from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from core.database import load_accounts, save_accounts
from core.proxy_manager import build_default_client_kwargs

router = APIRouter(prefix="/auth")

@router.post("/device-code")
async def get_device_code():
    try:
        region = "us-east-1"
        register_url = f"https://oidc.{region}.amazonaws.com/client/register"
        device_url = f"https://oidc.{region}.amazonaws.com/device_authorization"
        
        async with httpx.AsyncClient(**build_default_client_kwargs()) as client:
            # 1. Register Client
            reg_res = await client.post(register_url, json={
                "clientName": "kiro-oauth-client",
                "clientType": "public",
                "scopes": ["codewhisperer:completions", "codewhisperer:analysis", "codewhisperer:conversations"],
                "grantTypes": ["urn:ietf:params:oauth:grant-type:device_code", "refresh_token"],
                "issuerUrl": "https://identitycenter.amazonaws.com/ssoins-722374e8c3c8e6c6"
            })
            if reg_res.status_code != 200:
                raise Exception("Register failed: " + reg_res.text)
            
            client_info = reg_res.json()
            
            # 2. Request Device Code
            dev_res = await client.post(device_url, json={
                "clientId": client_info["clientId"],
                "clientSecret": client_info["clientSecret"],
                "startUrl": "https://view.awsapps.com/start"
            })
            
            if dev_res.status_code != 200:
                raise Exception("Device auth failed: " + dev_res.text)
                
            dev_data = dev_res.json()
            
            return {
                "success": True,
                "deviceCode": dev_data["deviceCode"],
                "userCode": dev_data["userCode"],
                "verificationUriComplete": dev_data["verificationUriComplete"],
                "expiresIn": dev_data["expiresIn"],
                "interval": dev_data.get("interval", 5),
                "_clientId": client_info["clientId"],
                "_clientSecret": client_info["clientSecret"]
            }
    except Exception as e:
        return JSONResponse(status_code=500, content={"success": False, "error": str(e)})

@router.post("/poll-token")
async def poll_token(req: Request):
    try:
        data = await req.json()
        email = (data.get("email") or "").strip()
        accounts = load_accounts()
        if not email:
            email = f"Account {len(accounts) + 1}"
        client_id = data["clientId"]
        client_secret = data["clientSecret"]
        device_code = data["deviceCode"]
        
        region = "us-east-1"
        token_url = f"https://oidc.{region}.amazonaws.com/token"
        
        async with httpx.AsyncClient(**build_default_client_kwargs()) as client:
            res = await client.post(token_url, json={
                "clientId": client_id,
                "clientSecret": client_secret,
                "deviceCode": device_code,
                "grantType": "urn:ietf:params:oauth:grant-type:device_code"
            })
            
            resp_data = res.json()
            
            if "accessToken" in resp_data:
                # Success!
                new_account = {
                    "id": str(uuid.uuid4()),
                    "email": email,
                    "type": "web_token",
                    "data": resp_data["accessToken"],
                    "refreshToken": resp_data.get("refreshToken", ""),
                    "clientId": client_id,
                    "clientSecret": client_secret,
                    "addedAt": datetime.datetime.now().isoformat(),
                    "lastRefresh": datetime.datetime.now().isoformat(),
                    "status": "active"
                }
                accounts.append(new_account)
                save_accounts(accounts)
                return {"success": True, "account": new_account}
            else:
                return {"success": False, "pending": True, "error": resp_data.get("error_description", "Pending")}
    except Exception as e:
        return JSONResponse(status_code=500, content={"success": False, "error": str(e)})
