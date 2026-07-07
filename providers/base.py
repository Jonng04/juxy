class BaseProvider:
    @staticmethod
    async def get_valid_access_token(account: dict) -> str:
        raise NotImplementedError

    @staticmethod
    async def check_credit(account: dict) -> dict:
        raise NotImplementedError

    @staticmethod
    async def generate_response(account: dict, path: str, body: dict, headers: dict):
        raise NotImplementedError

    @staticmethod
    async def fetch_available_models(account: dict) -> list:
        return []

    @staticmethod
    async def test_connectivity(account: dict, target_model_id: str) -> dict:
        raise NotImplementedError

    @staticmethod
    async def set_overage_status(account: dict, enabled: bool) -> str:
        raise NotImplementedError

    @staticmethod
    async def consume_reset_credit(account: dict) -> dict:
        raise NotImplementedError
