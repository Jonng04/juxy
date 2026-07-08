import uuid
import datetime
from fastapi import APIRouter, Request, HTTPException
from fastapi.responses import JSONResponse
from core.database import load_accounts, save_accounts
from providers.factory import ProviderFactory
from routes.kiro_oauth import (
    refresh_token,
    normalize_account,
    resolve_profile_arn,
    fetch_account_email,
)

router = APIRouter()


async def _autofill_email(account: dict, custom_email: str = None) -> str:
    if custom_email and custom_email.strip():
        return custom_email.strip()
    real_email, real_user_id = await fetch_account_email(account)
    if real_user_id:
        account["userId"] = real_user_id
    if real_email:
        return real_email
    current = account.get("email") or ""
    if current and not current.startswith("Account ") and not current.startswith("Account"):
        return current
    return f"Account {len(load_accounts()) + 1}"


def _persist_account(account: dict):
    accounts = load_accounts()
    existing_index = next((i for i, item in enumerate(accounts) if item.get("id") == account.get("id")), None)
    if existing_index is None:
        accounts.append(account)
    else:
        accounts[existing_index] = account
    save_accounts(accounts)


@router.get("/accounts")
async def get_accounts():
    return load_accounts()


@router.put("/accounts/{account_id}")
async def update_account(account_id: str, req: Request):
    data = await req.json()
    accounts = load_accounts()
    account = next((a for a in accounts if a.get("id") == account_id), None)
    if not account:
        return JSONResponse(status_code=404, content={"success": False, "error": "Account not found"})
    if "enabled" in data:
        account["enabled"] = bool(data.get("enabled"))
        account["status"] = "active" if account["enabled"] else "disabled"
        if account["enabled"] and account.get("banStatus") in (None, ""):
            account["banStatus"] = "ACTIVE"
    if "email" in data:
        account["email"] = (data.get("email") or account.get("email") or "").strip()
    if "machineId" in data:
        account["machineId"] = str(data.get("machineId") or "").strip()
    if "weight" in data:
        account["weight"] = int(data.get("weight") or 1)
    if "proxyURL" in data:
        account["proxyURL"] = str(data.get("proxyURL") or "").strip()
        if account["proxyURL"]:
            account["proxyProviderId"] = ""
    if "proxyProviderId" in data:
        account["proxyProviderId"] = str(data.get("proxyProviderId") or "").strip()
        if account["proxyProviderId"]:
            account["proxyURL"] = ""
            account["currentProxyURL"] = ""
    if "overageStatus" in data:
        account["overageStatus"] = str(data.get("overageStatus") or "DISABLED").strip().upper()
    if "groups" in data:
        account["groups"] = [str(g).strip() for g in data.get("groups") or [] if str(g).strip()]
    save_accounts(accounts)
    return {"success": True, "account": account}


@router.post("/accounts/import")
@router.post("/add-account-direct")
async def add_account_direct(req: Request):
    try:
        data_body = await req.json()
        account = normalize_account({
            **data_body,
            "email": (data_body.get("email") or "").strip(),
            "provider": "kiro",
        })
        account["groups"] = [str(g).strip() for g in data_body.get("groups") or [] if str(g).strip()] or ["default"]
        if not account.get("accessToken") and not account.get("refreshToken"):
            raise HTTPException(status_code=400, detail="Missing accessToken or refreshToken")
        if account.get("refreshToken") and (not account.get("accessToken") or account.get("expiresAt", 0) <= 0):
            try:
                account = await refresh_token(account)
            except Exception as refresh_exc:
                account["lastError"] = str(refresh_exc)
        account["email"] = await _autofill_email(account, data_body.get("email"))
        _persist_account(account)
        return {"success": True, "account": account}
    except HTTPException as he:
        raise he
    except Exception as e:
        return JSONResponse(status_code=500, content={"success": False, "error": str(e)})


@router.post("/accounts/{account_id}/refresh")
async def refresh_account(account_id: str):
    accounts = load_accounts()
    account = next((a for a in accounts if a.get("id") == account_id), None)
    if not account:
        return JSONResponse(status_code=404, content={"success": False, "error": "Account not found"})
    try:
        refreshed = await refresh_token(normalize_account(account))
        refreshed["email"] = await _autofill_email(refreshed, account.get("email"))
        _persist_account(refreshed)
        return {"success": True, "account": refreshed}
    except Exception as e:
        account["lastError"] = str(e)
        save_accounts(accounts)
        return JSONResponse(status_code=500, content={"success": False, "error": str(e)})


@router.post("/accounts/{account_id}/validate")
async def validate_account(account_id: str):
    result = await check_account_credit(account_id)
    return result


@router.post("/accounts/{account_id}/profile-arn")
async def resolve_account_profile_arn(account_id: str):
    accounts = load_accounts()
    account = next((a for a in accounts if a.get("id") == account_id), None)
    if not account:
        return JSONResponse(status_code=404, content={"success": False, "error": "Account not found"})
    try:
        arn = await resolve_profile_arn(account)
        account["profileArn"] = arn
        save_accounts(accounts)
        return {"success": True, "profileArn": arn, "account": account}
    except Exception as e:
        account["lastError"] = str(e)
        save_accounts(accounts)
        return JSONResponse(status_code=500, content={"success": False, "error": str(e)})


@router.get("/accounts/{account_id}/credit")
async def check_account_credit(account_id: str):
    accounts = load_accounts()
    account = next((a for a in accounts if a.get("id") == account_id), None)
    if not account:
        return JSONResponse(status_code=404, content={"success": False, "error": "Account not found"})

    provider_cls = ProviderFactory.get_provider(account.get("provider", "kiro"))
    result = await provider_cls.check_credit(account)
    if result.get("success"):
        account["quotaCooldownUntil"] = 0
        if "lastError" in account and "Tạm ngưng" in account["lastError"]:
            account["lastError"] = ""
        # The provider usually saves account itself, but just to be sure
        _persist_account(account)
    return result


@router.post("/accounts/{account_id}/reset-usage")
async def reset_account_usage(account_id: str):
    accounts = load_accounts()
    account = next((a for a in accounts if a.get("id") == account_id), None)
    if not account:
        return JSONResponse(status_code=404, content={"success": False, "error": "Account not found"})

    provider_cls = ProviderFactory.get_provider(account.get("provider", "kiro"))
    try:
        return await provider_cls.consume_reset_credit(account)
    except NotImplementedError:
        return JSONResponse(status_code=400, content={"success": False, "error": "Reset usage is only supported for Codex provider"})



@router.post("/accounts/batch")
async def batch_accounts(req: Request):
    data = await req.json()
    ids = set(data.get("ids") or [])
    action = (data.get("action") or "").strip().lower()
    if not ids:
        raise HTTPException(status_code=400, detail="ids is required")
    if action not in {"enable", "disable", "delete", "refresh"}:
        raise HTTPException(status_code=400, detail="Unsupported batch action")

    count = 0
    refreshed = 0
    failed = 0
    
    accounts = load_accounts()

    if action == "delete":
        kept = [a for a in accounts if a.get("id") not in ids]
        count = len(accounts) - len(kept)
        accounts[:] = kept
        save_accounts(accounts)
        return {"success": True, "action": action, "count": count}

    for account in list(accounts):
        if account.get("id") not in ids:
            continue
        if action in {"enable", "disable"}:
            account["enabled"] = action == "enable"
            account["status"] = "active" if account["enabled"] else "disabled"
            count += 1
        elif action == "refresh":
            try:
                refreshed_account = await refresh_token(normalize_account(account))
                account.clear()
                account.update(refreshed_account)
                refreshed += 1
            except Exception as exc:
                account["lastError"] = str(exc)
                failed += 1
    save_accounts(accounts)
    return {"success": True, "action": action, "count": count, "refreshed": refreshed, "failed": failed}


@router.delete("/accounts/{account_id}")
async def delete_account(account_id: str):
    accounts = load_accounts()
    for i, a in enumerate(accounts):
        if a.get("id") == account_id:
            accounts.pop(i)
            break
    save_accounts(accounts)
    return {"success": True}



async def fetch_available_models(account: dict) -> list:
    provider_cls = ProviderFactory.get_provider(account.get("provider", "kiro"))
    return await provider_cls.fetch_available_models(account)

async def set_overage_status_aws(account: dict, enabled: bool) -> str:
    provider_cls = ProviderFactory.get_provider(account.get("provider", "kiro"))
    return await provider_cls.set_overage_status(account, enabled)

@router.get("/accounts/{account_id}/models")
@router.post("/accounts/{account_id}/models/refresh")
async def get_account_models(account_id: str):
    accounts = load_accounts()
    account = next((a for a in accounts if a.get("id") == account_id), None)
    if not account:
        return JSONResponse(status_code=404, content={"success": False, "error": "Account not found"})
    try:
        models_list = await fetch_available_models(account)
        account["models"] = models_list
        save_accounts(accounts)
        return {"success": True, "models": models_list}
    except Exception as e:
        return JSONResponse(status_code=500, content={"success": False, "error": str(e)})

@router.get("/accounts/{account_id}/overage")
async def get_account_overage(account_id: str):
    accounts = load_accounts()
    account = next((a for a in accounts if a.get("id") == account_id), None)
    if not account:
        return JSONResponse(status_code=404, content={"success": False, "error": "Account not found"})
    return {"success": True, "overageStatus": account.get("overageStatus", "DISABLED")}

@router.post("/accounts/{account_id}/overage")
async def toggle_account_overage(account_id: str, req: Request):
    accounts = load_accounts()
    account = next((a for a in accounts if a.get("id") == account_id), None)
    if not account:
        return JSONResponse(status_code=404, content={"success": False, "error": "Account not found"})
    try:
        data = await req.json()
        enabled = bool(data.get("enabled"))
        status = await set_overage_status_aws(account, enabled)
        save_accounts(accounts)
        return {"success": True, "overageStatus": status}
    except Exception as e:
        return JSONResponse(status_code=500, content={"success": False, "error": str(e)})
