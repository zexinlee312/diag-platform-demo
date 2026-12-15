from functools import lru_cache
from typing import Dict, List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "diaghub-backend"
    debug: bool = True
    cors_origins: List[str] = ["*"]
    database_url: str = "postgresql+asyncpg://diag:diag_pass@127.0.0.1:5432/diag_db"
    port: int = 8000
    s2s_strict: bool = False
    s2s_app_secrets: Dict[str, str] = {
        "tool-inspector": "dev-secret-inspector",
        "tool-terminal": "dev-secret-terminal",
        "tool-health": "dev-secret-health",
    }


@lru_cache
def get_settings() -> Settings:
    return Settings()
