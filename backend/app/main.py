from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.database import AsyncSessionLocal, Base, engine, get_db
from app.core.exceptions import register_exception_handlers
from app.core.schemas import ApiResult, ok
from app.core.telemetry import RequestIDMiddleware

# 导入各业务模块 ORM 模型，确保注册到 Base.metadata
import app.modules.portal.models  # noqa: F401
import app.modules.workspace.models  # noqa: F401
from app.modules.knowledge.router import router as knowledge_router
from app.modules.portal.router import router as portal_router
from app.modules.portal.seed import seed_portal_data
from app.modules.workspace.router import router as workspace_router

settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    async with AsyncSessionLocal() as session:
        await seed_portal_data(session)
    yield
    await engine.dispose()


app = FastAPI(
    title="DiagHub Backend (Modular Monolith)",
    description="统一诊断应用中心模块化单体后端（Portal + Workspace + Knowledge）",
    version="0.2.0",
    lifespan=lifespan,
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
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


@app.get("/api/health", response_model=ApiResult[dict], tags=["system"])
async def health_check(db: AsyncSession = Depends(get_db)) -> ApiResult[dict]:
    await db.execute(text("SELECT 1"))
    return ok(
        {
            "app": settings.app_name,
            "architecture": "modular-monolith",
            "modules": ["portal", "workspace", "knowledge"],
            "database": "connected",
        }
    )


app.include_router(portal_router)
app.include_router(workspace_router)
app.include_router(knowledge_router)
