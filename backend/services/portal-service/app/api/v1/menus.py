from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from diag_common.auth import CurrentUser, get_current_user
from diag_common.schemas import ApiResult, ok
from app.db.session import get_db
from app.schemas.menu import MenuTreeResponse, ReplaceMenuTreeRequest
from app.services.menu_service import MenuService

router = APIRouter(prefix="/menus", tags=["menus"])


@router.get("", response_model=ApiResult[MenuTreeResponse])
async def get_menus(
    include_hidden: bool = Query(default=False, alias="includeHidden"),
    db: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
) -> ApiResult[MenuTreeResponse]:
    """获取当前用户可见的数据驱动菜单树（从 PostgreSQL 动态组装）。"""
    service = MenuService(db)
    data = await service.get_menu_tree(user=user, include_hidden=include_hidden)
    return ok(data)


@router.put("/tree", response_model=ApiResult[MenuTreeResponse])
async def replace_menu_tree(
    payload: ReplaceMenuTreeRequest,
    db: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
) -> ApiResult[MenuTreeResponse]:
    """整棵菜单树配置保存入库，自动递增版本号供前端热更新。"""
    service = MenuService(db)
    data = await service.replace_menu_tree(menus=payload.menus, user=user)
    return ok(data, message="菜单配置已保存至 PostgreSQL")


@router.post("/reset", response_model=ApiResult[MenuTreeResponse])
async def reset_menus(
    db: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
) -> ApiResult[MenuTreeResponse]:
    """重置菜单树为系统默认种子配置。"""
    service = MenuService(db)
    data = await service.reset_menus(user=user)
    return ok(data, message="菜单配置已恢复默认")


@router.delete("/{menu_id}", response_model=ApiResult[dict])
async def delete_menu(
    menu_id: str,
    db: AsyncSession = Depends(get_db),
    _user: CurrentUser = Depends(get_current_user),
) -> ApiResult[dict]:
    """删除指定菜单节点及其子节点。"""
    service = MenuService(db)
    result = await service.delete_menu(menu_id)
    return ok(result, message="菜单节点已删除")
