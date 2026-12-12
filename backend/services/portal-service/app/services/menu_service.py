from datetime import datetime, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from diag_common.auth import CurrentUser
from diag_common.exceptions import AppException
from app.db.seed import build_seed_menu_models
from app.models.menu import PortalMenu
from app.repositories.menu_repo import MenuRepository
from app.schemas.menu import (
    MenuActionSchema,
    MenuBadgeSchema,
    MenuNodeSchema,
    MenuRuntimeSchema,
    MenuTreeResponse,
)


def _next_version() -> str:
    return f"pg-{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}"


def _has_role_access(required_roles: list[str] | None, user_roles: list[str]) -> bool:
    if not required_roles:
        return True
    if "admin" in user_roles:
        return True
    return bool(set(required_roles).intersection(user_roles))


def _row_to_schema(row: PortalMenu, children: list[MenuNodeSchema] | None = None) -> MenuNodeSchema:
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


class MenuService:
    def __init__(self, db: AsyncSession):
        self.repo = MenuRepository(db)

    async def get_menu_tree(
        self,
        user: CurrentUser,
        include_hidden: bool = False,
    ) -> MenuTreeResponse:
        rows = await self.repo.list_all()
        version = await self.repo.get_version()

        filtered = [
            row
            for row in rows
            if (include_hidden or row.visible)
            and _has_role_access(row.required_roles, user.roles)
        ]

        children_map: dict[str | None, list[PortalMenu]] = {}
        for row in filtered:
            children_map.setdefault(row.parent_id, []).append(row)

        def build(parent_id: str | None) -> list[MenuNodeSchema]:
            siblings = sorted(
                children_map.get(parent_id, []),
                key=lambda r: (r.sort_order, r.id),
            )
            nodes: list[MenuNodeSchema] = []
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
        menus: list[MenuNodeSchema],
        user: CurrentUser,
    ) -> MenuTreeResponse:
        flat_rows: list[PortalMenu] = []
        seen_ids: set[str] = set()

        def flatten(nodes: list[MenuNodeSchema], parent_id: str | None) -> None:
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
        next_version = _next_version()
        await self.repo.replace_all(flat_rows, next_version)
        return await self.get_menu_tree(user=user)

    async def reset_menus(self, user: CurrentUser) -> MenuTreeResponse:
        next_version = _next_version()
        await self.repo.replace_all(build_seed_menu_models(), next_version)
        return await self.get_menu_tree(user=user)

    async def delete_menu(self, menu_id: str) -> dict[str, int | str]:
        existing = await self.repo.get_by_id(menu_id)
        if not existing:
            raise AppException(code=20404, message=f"菜单节点不存在: {menu_id}", status_code=404)
        deleted = await self.repo.delete_node_and_descendants(menu_id, _next_version())
        return {"id": menu_id, "deleted": deleted}
