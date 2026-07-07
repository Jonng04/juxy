from typing import Type
from providers.base import BaseProvider

class ProviderFactory:
    @staticmethod
    def get_provider(provider_name: str) -> Type[BaseProvider]:
        name = (provider_name or "kiro").strip().lower()
        if name == "antigravity":
            from providers.antigravity import AntigravityProvider
            return AntigravityProvider
        elif name == "codex":
            from providers.codex import CodexProvider
            return CodexProvider
        else:
            # anthropic uses Kiro behind the scenes
            from providers.kiro import KiroProvider
            return KiroProvider
