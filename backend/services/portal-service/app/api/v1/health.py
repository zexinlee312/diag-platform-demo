from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from diag_common.schemas import ApiResult, ok
from app.core.config import get_settings
from app.db.session import get_db

router = APIRouter(tags=["health"])


@router.get("/health", response_model=ApiResult[dict])
async def health_check(db: AsyncSession = Depends(get_db)) -> ApiResult[dict]:
    await db.execute(text("SELECT 1"))
    settings = get_settings()
    return ok(
        {
            "service": settings.service_name,
            "status": "healthy",
            "database": "connected",
        }
    )
