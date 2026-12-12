from datetime import datetime, timezone

from fastapi import APIRouter, Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from diag_common.auth import CurrentUser, get_current_user
from diag_common.config import BaseServiceSettings
from diag_common.exceptions import register_exception_handlers
from diag_common.schemas import ApiResult, ok
from diag_common.telemetry import RequestIDMiddleware


class KnowledgeSettings(BaseServiceSettings):
    service_name: str = "knowledge-service"
    database_url: str = "postgresql+asyncpg://diag:diag_pass@127.0.0.1:5432/knowledge_db"
    port: int = 8003


settings = KnowledgeSettings()

app = FastAPI(
    title="DiagHub KnowledgeService",
    description="诊断知识库与排障手册服务（预留：Runbook CRUD、故障特征关联、全文/向量检索）",
    version="0.1.0",
    docs_url="/api/knowledge/docs",
    openapi_url="/api/knowledge/openapi.json",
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

router = APIRouter(prefix="/api/knowledge", tags=["knowledge"])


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
