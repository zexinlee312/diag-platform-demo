from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import CurrentUser, get_current_user
from app.core.database import get_db
from app.core.schemas import ApiResult, ok
from app.modules.portal.schemas import (
    ContextOptionsResponse,
    MenuTreeResponse,
    ReplaceMenuTreeRequest,
)
from app.modules.portal.service import PortalService

router = APIRouter(prefix="/api/portal", tags=["portal"])


@router.get("/menus", response_model=ApiResult[MenuTreeResponse])
async def get_menus(
    include_hidden: bool = Query(default=False, alias="includeHidden"),
    db: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
) -> ApiResult[MenuTreeResponse]:
    """获取当前用户可见的数据驱动菜单树（PostgreSQL 持久化）。"""
    data = await PortalService(db).get_menu_tree(user=user, include_hidden=include_hidden)
    return ok(data)


@router.put("/menus/tree", response_model=ApiResult[MenuTreeResponse])
async def replace_menu_tree(
    payload: ReplaceMenuTreeRequest,
    db: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
) -> ApiResult[MenuTreeResponse]:
    """保存整棵菜单树至 PostgreSQL，自动递增版本号供前端热更新。"""
    data = await PortalService(db).replace_menu_tree(menus=payload.menus, user=user)
    return ok(data, message="菜单配置已保存至 PostgreSQL")


@router.post("/menus/reset", response_model=ApiResult[MenuTreeResponse])
async def reset_menus(
    db: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
) -> ApiResult[MenuTreeResponse]:
    """恢复默认菜单树种子配置。"""
    data = await PortalService(db).reset_menus(user=user)
    return ok(data, message="菜单配置已恢复默认")


@router.delete("/menus/{menu_id}", response_model=ApiResult[dict])
async def delete_menu(
    menu_id: str,
    db: AsyncSession = Depends(get_db),
    _user: CurrentUser = Depends(get_current_user),
) -> ApiResult[dict]:
    """删除指定菜单节点及其子节点。"""
    result = await PortalService(db).delete_menu(menu_id)
    return ok(result, message="菜单节点已删除")


@router.get("/context/options", response_model=ApiResult[ContextOptionsResponse])
async def get_context_options(
    db: AsyncSession = Depends(get_db),
) -> ApiResult[ContextOptionsResponse]:
    """获取顶栏诊断上下文可选字典（集群 / 节点 / 时间窗）。"""
    data = await PortalService(db).get_context_options()
    return ok(data)
