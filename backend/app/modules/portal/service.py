from datetime import datetime, timezone
from typing import Dict, List, Optional, Set, Union

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import CurrentUser
from app.core.exceptions import AppException
from app.modules.portal.models import PortalMenu
from app.modules.portal.repository import PortalRepository
from app.modules.portal.schemas import (
    ContextOptionItem,
    ContextOptionsResponse,
    MenuActionSchema,
    MenuBadgeSchema,
    MenuNodeSchema,
    MenuRuntimeSchema,
    MenuTreeResponse,
)
from app.modules.portal.seed import build_seed_menu_models


def _next_version() -> str:
    return f"pg-{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}"


def _has_role_access(required_roles: Optional[List[str]], user_roles: List[str]) -> bool:
    if not required_roles:
        return True
    if "admin" in user_roles:
        return True
    return bool(set(required_roles).intersection(user_roles))


def _row_to_schema(row: PortalMenu, children: Optional[List[MenuNodeSchema]] = None) -> MenuNodeSchema:
    return MenuNodeSchema(
        id=row.id,
        type=row.type,  # type: ignore[arg-type]
        title=row.title,
        shortTitle=row.short_title,
        subtitle=row.subtitle,
        icon=row.icon,
        badge=MenuBadgeSchema(**row.badge) if row.badge else None,
        order=row.sort_order,
        visible=row.visible,
        defaultExpanded=row.default_expanded,
        requiredRoles=row.required_roles,
        children=children if row.type == "group" else None,
        action=MenuActionSchema(**row.action) if row.action else None,
        runtime=MenuRuntimeSchema(**row.runtime) if row.runtime else None,
    )


class PortalService:
    """
    Portal 模块对外暴露的领域服务。
    规范：其他业务模块（workspace / knowledge）如需读取菜单或工具元数据，必须通过此类调用，严禁直接查 portal_* 表。
    """

    def __init__(self, db: AsyncSession):
        self.repo = PortalRepository(db)

    async def get_menu_tree(
        self,
        user: CurrentUser,
        include_hidden: bool = False,
    ) -> MenuTreeResponse:
        rows = await self.repo.list_menus()
        version = await self.repo.get_menu_version()

        filtered = [
            row
            for row in rows
            if (include_hidden or row.visible)
            and _has_role_access(row.required_roles, user.roles)
        ]

        children_map: Dict[Optional[str], List[PortalMenu]] = {}
        for row in filtered:
            children_map.setdefault(row.parent_id, []).append(row)

        def build(parent_id: Optional[str]) -> List[MenuNodeSchema]:
            siblings = sorted(
                children_map.get(parent_id, []),
                key=lambda r: (r.sort_order, r.id),
            )
            nodes: List[MenuNodeSchema] = []
            for row in siblings:
                if row.type == "group":
                    sub = build(row.id)
                    if sub or include_hidden:
                        nodes.append(_row_to_schema(row, children=sub))
                else:
                    nodes.append(_row_to_schema(row))
            return nodes

        return MenuTreeResponse(version=version, menus=build(None))

    async def replace_menu_tree(
        self,
        menus: List[MenuNodeSchema],
        user: CurrentUser,
    ) -> MenuTreeResponse:
        flat_rows: List[PortalMenu] = []
        seen_ids: Set[str] = set()

        def flatten(nodes: List[MenuNodeSchema], parent_id: Optional[str]) -> None:
            for idx, node in enumerate(nodes):
                if node.id in seen_ids:
                    raise AppException(
                        code=20001,
                        message=f"菜单配置存在重复 ID: {node.id}",
                        status_code=400,
                    )
                seen_ids.add(node.id)
                flat_rows.append(
                    PortalMenu(
                        id=node.id,
                        parent_id=parent_id,
                        type=node.type,
                        title=node.title,
                        short_title=node.shortTitle,
                        subtitle=node.subtitle,
                        icon=node.icon,
                        badge=node.badge.model_dump(exclude_none=True) if node.badge else None,
                        sort_order=node.order if node.order is not None else idx + 1,
                        visible=node.visible,
                        default_expanded=node.defaultExpanded,
                        required_roles=node.requiredRoles,
                        action=node.action.model_dump(exclude_none=True) if node.action else None,
                        runtime=node.runtime.model_dump(exclude_none=True)
                        if node.runtime
                        else None,
                    )
                )
                if node.type == "group" and node.children:
                    flatten(node.children, node.id)

        flatten(menus, None)
        await self.repo.replace_all_menus(flat_rows, _next_version())
        return await self.get_menu_tree(user=user)

    async def reset_menus(self, user: CurrentUser) -> MenuTreeResponse:
        await self.repo.replace_all_menus(build_seed_menu_models(), _next_version())
        return await self.get_menu_tree(user=user)

    async def delete_menu(self, menu_id: str) -> Dict[str, Union[int, str]]:
        existing = await self.repo.get_menu_by_id(menu_id)
        if not existing:
            raise AppException(code=20404, message=f"菜单节点不存在: {menu_id}", status_code=404)
        deleted = await self.repo.delete_menu_tree(menu_id, _next_version())
        return {"id": menu_id, "deleted": deleted}

    async def get_context_options(self) -> ContextOptionsResponse:
        rows = await self.repo.list_context_options()
        clusters: List[ContextOptionItem] = []
        nodes: List[ContextOptionItem] = []
        time_ranges: List[ContextOptionItem] = []

        for row in rows:
            item = ContextOptionItem(value=row.value, label=row.label)
            if row.category == "cluster":
                clusters.append(item)
            elif row.category == "node":
                nodes.append(item)
            elif row.category == "time_range":
                time_ranges.append(item)

        return ContextOptionsResponse(clusters=clusters, nodes=nodes, timeRanges=time_ranges)
