from functools import lru_cache

from diag_common.config import BaseServiceSettings


class PortalSettings(BaseServiceSettings):
    service_name: str = "portal-service"
    database_url: str = "postgresql+asyncpg://diag:diag_pass@127.0.0.1:5432/portal_db"
    port: int = 8001


@lru_cache
def get_settings() -> PortalSettings:
    return PortalSettings()
