from core.database import load_accounts
from providers.factory import ProviderFactory

SUPPORTED_PROVIDERS = {"kiro", "codex", "anthropic", "antigravity"}

async def test_model_connectivity(provider: str, target_model_id: str):
    if not target_model_id:
        return {"success": False, "error": "Target Model ID is required"}

    if provider not in SUPPORTED_PROVIDERS:
        return {"success": False, "error": f"Nhà cung cấp {provider} hiện chưa hỗ trợ test."}

    account_provider = "kiro" if provider == "anthropic" else provider
    test_accounts = [
        acc for acc in load_accounts()
        if acc.get("provider", "kiro") == account_provider
        and acc.get("enabled") is not False
        and acc.get("banStatus", "ACTIVE") == "ACTIVE"
    ]
    if not test_accounts:
        return {"success": False, "error": f"No active {account_provider} account in pool to test {provider} model"}

    provider_cls = ProviderFactory.get_provider(provider)
    auth_errors = []
    backend_errors = []

    for account in test_accounts:
        try:
            result = await provider_cls.test_connectivity(account, target_model_id)
            if result.get("success"):
                return result
            backend_errors.append(result.get("error") or "Provider returned unsuccessful test result")
        except PermissionError as exc:
            auth_errors.append(str(exc))
        except Exception as exc:
            backend_errors.append(str(exc))

    if backend_errors:
        return {"success": False, "error": f"Model hoặc runtime {provider} hiện từ chối request này trên toàn bộ tài khoản đang có: {backend_errors[0][:240]}"}

    if auth_errors:
        return {"success": False, "error": f"Model này đang bị {provider} runtime từ chối bằng token hiện có trên toàn bộ tài khoản. Tài khoản có thể vẫn sống cho model khác, nhưng model/path này chưa dùng được."}

    return {"success": False, "error": f"Không test được model do không có phản hồi hợp lệ từ {provider}."}
