from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.context import DiagContextOption


class ContextRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def list_enabled(self) -> list[DiagContextOption]:
        stmt = (
            select(DiagContextOption)
            .where(DiagContextOption.enabled.is_(True))
            .order_by(DiagContextOption.category.asc(), DiagContextOption.sort_order.asc())
        )
        result = await self.db.execute(stmt)
        return list(result.scalars().all())
