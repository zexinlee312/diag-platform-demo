from pydantic_settings import BaseSettings, SettingsConfigDict


class BaseServiceSettings(BaseSettings):
    """所有微服务共享的基础配置基类，支持从 .env 与环境变量覆盖。"""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    service_name: str = "diag-service"
    debug: bool = True
    cors_origins: list[str] = ["*"]
    database_url: str = "postgresql+asyncpg://diag:diag_pass@127.0.0.1:5432/portal_db"
