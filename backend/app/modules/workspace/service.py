from datetime import datetime, timedelta, timezone
from typing import List, Optional
from uuid import uuid4

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import CurrentUser, ServiceClient
from app.core.exceptions import AppException
from app.modules.workspace.models import WorkspaceHandoff
from app.modules.workspace.repository import WorkspaceRepository
from app.modules.workspace.schemas import (
    CreateHandoffRequest,
    HandoffContextPayloadSchema,
    HandoffResponse,
)


def _to_response(row: WorkspaceHandoff) -> HandoffResponse:
    return HandoffResponse(
        handoffId=row.id,
        sourceToolId=row.source_tool_id,
        targetToolId=row.target_tool_id,
        fileId=row.file_id,
        fileName=row.file_name,
        summary=row.summary,
        context=HandoffContextPayloadSchema(**row.payload),
        createdBy=row.created_by,
        createdAt=row.created_at,
        expiresAt=row.expires_at,
    )


class WorkspaceService:
    """Workspace 领域服务：负责跨工具数据分析上下文存证、权限校验与查询。"""

    def __init__(self, db: AsyncSession):
        self.repo = WorkspaceRepository(db)

    async def create_handoff(
        self,
        payload: CreateHandoffRequest,
        user: CurrentUser,
        service_client: Optional[ServiceClient] = None,
    ) -> HandoffResponse:
        if (
            service_client
            and service_client.verified
            and service_client.app_id != payload.sourceToolId
        ):
            raise AppException(
                code=30403,
                message=f"服务身份 {service_client.app_id} 无权以 {payload.sourceToolId} 身份创建交接上下文",
                status_code=403,
            )

        now = datetime.now(timezone.utc)
        expires_at = now + timedelta(seconds=payload.ttlSeconds)
        handoff_id = f"hf_{uuid4().hex[:12]}"
        summary = payload.context.findings.summary if payload.context.findings else None

        row = WorkspaceHandoff(
            id=handoff_id,
            source_tool_id=payload.sourceToolId,
            target_tool_id=payload.targetToolId,
            file_id=payload.context.target.fileId,
            file_name=payload.context.target.fileName,
            summary=summary,
            payload=payload.context.model_dump(exclude_none=True),
            created_by=user.user_id,
            created_at=now,
            expires_at=expires_at,
        )
        saved = await self.repo.create_handoff(row)
        return _to_response(saved)

    async def get_handoff(
        self,
        handoff_id: str,
        _user: CurrentUser,
        service_client: Optional[ServiceClient] = None,
    ) -> HandoffResponse:
        row = await self.repo.get_handoff(handoff_id)
        if not row:
            raise AppException(
                code=30404,
                message=f"分析交接上下文不存在: {handoff_id}",
                status_code=404,
            )
        if row.expires_at <= datetime.now(timezone.utc):
            raise AppException(
                code=30410,
                message=f"分析交接上下文已过期: {handoff_id}",
                status_code=410,
            )
        if (
            service_client
            and service_client.verified
            and service_client.app_id not in (row.target_tool_id, row.source_tool_id)
        ):
            raise AppException(
                code=30403,
                message=f"子应用 {service_client.app_id} 无权读取目标为 {row.target_tool_id} 的交接上下文",
                status_code=403,
            )
        return _to_response(row)

    async def list_recent_handoffs(self, limit: int = 20) -> List[HandoffResponse]:
        rows = await self.repo.list_recent_handoffs(limit=limit)
        now = datetime.now(timezone.utc)
        return [_to_response(r) for r in rows if r.expires_at > now]
