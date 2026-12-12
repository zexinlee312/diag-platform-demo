from fastapi import APIRouter

from app.api.v1 import context, health, menus

api_router = APIRouter(prefix="/api/portal")
api_router.include_router(health.router)
api_router.include_router(menus.router)
api_router.include_router(context.router)
