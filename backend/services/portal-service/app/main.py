from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from diag_common.database import Base
from diag_common.exceptions import register_exception_handlers
from diag_common.telemetry import RequestIDMiddleware

import app.models  # noqa: F401  确保所有 ORM 表注册到 Base.metadata
from app.api.v1.router import api_router
from app.core.config import get_settings
from app.db.seed import seed_initial_data
from app.db.session import AsyncSessionLocal, engine

settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # 启动时确保表存在并幂等写入初始种子数据（生产环境建议由 Alembic 迁移管理）
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    async with AsyncSessionLocal() as session:
        await seed_initial_data(session)
    yield
    await engine.dispose()


app = FastAPI(
    title="DiagHub PortalService",
    description="统一诊断应用中心基础设施服务（数据驱动菜单树、工具注册、全局上下文元数据）",
    version="0.1.0",
    lifespan=lifespan,
    docs_url="/api/portal/docs",
    openapi_url="/api/portal/openapi.json",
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
app.include_router(api_router)
