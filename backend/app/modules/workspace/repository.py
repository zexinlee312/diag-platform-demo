from typing import List, Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.workspace.models import WorkspaceHandoff


class WorkspaceRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create_handoff(self, row: WorkspaceHandoff) -> WorkspaceHandoff:
        self.db.add(row)
        await self.db.commit()
        await self.db.refresh(row)
        return row

    async def get_handoff(self, handoff_id: str) -> Optional[WorkspaceHandoff]:
        return await self.db.get(WorkspaceHandoff, handoff_id)

    async def list_recent_handoffs(self, limit: int = 20) -> List[WorkspaceHandoff]:
        stmt = (
            select(WorkspaceHandoff)
            .order_by(WorkspaceHandoff.created_at.desc())
            .limit(limit)
        )
        result = await self.db.execute(stmt)
        return list(result.scalars().all())
