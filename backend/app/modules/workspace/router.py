from datetime import datetime, timezone
from typing import List

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import CurrentUser, ServiceClient, get_current_user, get_service_client
from app.core.database import get_db
from app.core.schemas import ApiResult, ok
from app.modules.workspace.schemas import CreateHandoffRequest, HandoffResponse
from app.modules.workspace.service import WorkspaceService

router = APIRouter(prefix="/api/workspace", tags=["workspace"])


@router.get("/hello", response_model=ApiResult[dict])
async def hello_world(user: CurrentUser = Depends(get_current_user)) -> ApiResult[dict]:
    """Workspace 模块 HelloWorld 测试接口。"""
    return ok(
        {
            "module": "workspace",
            "greeting": "Hello from workspace module!",
            "operator": user.username,
            "roles": user.roles,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    )


@router.post("/handoffs", response_model=ApiResult[HandoffResponse])
async def create_handoff(
    payload: CreateHandoffRequest,
    db: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
    service_client: ServiceClient = Depends(get_service_client),
) -> ApiResult[HandoffResponse]:
    """保存跨应用数据分析上下文快照（Claim-Check 存证），返回短句柄 handoffId。"""
    data = await WorkspaceService(db).create_handoff(
        payload=payload, user=user, service_client=service_client
    )
    return ok(data, message="分析交接上下文已保存")


@router.get("/handoffs", response_model=ApiResult[List[HandoffResponse]])
async def list_recent_handoffs(
    limit: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    _user: CurrentUser = Depends(get_current_user),
) -> ApiResult[List[HandoffResponse]]:
    """查询近期未过期的跨应用分析交接记录。"""
    data = await WorkspaceService(db).list_recent_handoffs(limit=limit)
    return ok(data)


@router.get("/handoffs/{handoff_id}", response_model=ApiResult[HandoffResponse])
async def get_handoff(
    handoff_id: str,
    db: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
    service_client: ServiceClient = Depends(get_service_client),
) -> ApiResult[HandoffResponse]:
    """根据 handoffId 拉取完整分析上下文（用于目标子应用还原现场）。"""
    data = await WorkspaceService(db).get_handoff(
        handoff_id=handoff_id, _user=user, service_client=service_client
    )
    return ok(data)
