from datetime import datetime, timezone

from fastapi import APIRouter, Depends

from app.core.auth import CurrentUser, get_current_user
from app.core.schemas import ApiResult, ok

router = APIRouter(prefix="/api/workspace", tags=["workspace"])


@router.get("/hello", response_model=ApiResult[dict])
async def hello_world(user: CurrentUser = Depends(get_current_user)) -> ApiResult[dict]:
    """Workspace 模块 HelloWorld 测试接口（后续扩展：个人偏好、诊断会话、异步指令任务）。"""
    return ok(
        {
            "module": "workspace",
            "greeting": "Hello from workspace module!",
            "operator": user.username,
            "roles": user.roles,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    )
