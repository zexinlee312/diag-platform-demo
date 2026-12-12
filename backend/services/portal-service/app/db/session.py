from collections.abc import AsyncGenerator

from sqlalchemy.ext.asyncio import AsyncSession

from diag_common.database import create_db_engine, create_session_factory
from app.core.config import get_settings

settings = get_settings()
engine = create_db_engine(settings.database_url, echo=False)
AsyncSessionLocal = create_session_factory(engine)


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with AsyncSessionLocal() as session:
        yield session
