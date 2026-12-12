from datetime import datetime, timezone

from fastapi import APIRouter, Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from diag_common.auth import CurrentUser, get_current_user
from diag_common.config import BaseServiceSettings
from diag_common.exceptions import register_exception_handlers
from diag_common.schemas import ApiResult, ok
from diag_common.telemetry import RequestIDMiddleware


class WorkspaceSettings(BaseServiceSettings):
    service_name: str = "workspace-service"
    database_url: str = "postgresql+asyncpg://diag:diag_pass@127.0.0.1:5432/workspace_db"
    port: int = 8002


settings = WorkspaceSettings()

app = FastAPI(
    title="DiagHub WorkspaceService",
    description="个人与团队工作台服务（预留：工作台偏好、诊断会话、异步指令任务）",
    version="0.1.0",
    docs_url="/api/workspace/docs",
    openapi_url="/api/workspace/openapi.json",
)

app.add_middleware(RequestIDMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
register_exception_handlers(app)

router = APIRouter(prefix="/api/workspace", tags=["workspace"])


@router.get("/health", response_model=ApiResult[dict])
async def health_check() -> ApiResult[dict]:
    return ok({"service": settings.service_name, "status": "healthy"})


@router.get("/hello", response_model=ApiResult[dict])
async def hello_world(user: CurrentUser = Depends(get_current_user)) -> ApiResult[dict]:
    """HelloWorld 联通测试接口。"""
    return ok(
        {
            "greeting": f"Hello from {settings.service_name}!",
            "operator": user.username,
            "roles": user.roles,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    )


app.include_router(router)
