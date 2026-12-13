from datetime import datetime, timezone

from fastapi import APIRouter, Depends

from app.core.auth import CurrentUser, get_current_user
from app.core.schemas import ApiResult, ok

router = APIRouter(prefix="/api/knowledge", tags=["knowledge"])


@router.get("/hello", response_model=ApiResult[dict])
async def hello_world(user: CurrentUser = Depends(get_current_user)) -> ApiResult[dict]:
    """Knowledge 模块 HelloWorld 测试接口（后续扩展：排障手册 Runbook CRUD 与检索）。"""
    return ok(
        {
            "module": "knowledge",
            "greeting": "Hello from knowledge module!",
            "operator": user.username,
            "roles": user.roles,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    )
