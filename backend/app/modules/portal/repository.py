from typing import Dict, List, Optional, Set

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.portal.models import PortalContextOption, PortalMenu, PortalMeta

MENU_VERSION_KEY = "menu_version"


class PortalRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def list_menus(self) -> List[PortalMenu]:
        stmt = select(PortalMenu).order_by(PortalMenu.sort_order.asc(), PortalMenu.id.asc())
        result = await self.db.execute(stmt)
        return list(result.scalars().all())

    async def get_menu_by_id(self, menu_id: str) -> Optional[PortalMenu]:
        return await self.db.get(PortalMenu, menu_id)

    async def get_menu_version(self) -> str:
        meta = await self.db.get(PortalMeta, MENU_VERSION_KEY)
        return meta.value if meta else "v1"

    async def set_menu_version(self, version: str) -> None:
        meta = await self.db.get(PortalMeta, MENU_VERSION_KEY)
        if meta:
            meta.value = version
        else:
            self.db.add(PortalMeta(key=MENU_VERSION_KEY, value=version))

    async def replace_all_menus(self, rows: List[PortalMenu], next_version: str) -> None:
        await self.db.execute(delete(PortalMenu))
        self.db.add_all(rows)
        await self.set_menu_version(next_version)
        await self.db.commit()

    async def delete_menu_tree(self, menu_id: str, next_version: str) -> int:
        all_rows = await self.list_menus()
        children_map: Dict[Optional[str], List[str]] = {}
        for row in all_rows:
            children_map.setdefault(row.parent_id, []).append(row.id)

        to_delete: Set[str] = set()
        stack = [menu_id]
        while stack:
            curr = stack.pop()
            if curr in to_delete:
                continue
            to_delete.add(curr)
            stack.extend(children_map.get(curr, []))

        stmt = delete(PortalMenu).where(PortalMenu.id.in_(to_delete))
        result = await self.db.execute(stmt)
        await self.set_menu_version(next_version)
        await self.db.commit()
        return result.rowcount or 0

    async def list_context_options(self) -> List[PortalContextOption]:
        stmt = (
            select(PortalContextOption)
            .where(PortalContextOption.enabled.is_(True))
            .order_by(PortalContextOption.category.asc(), PortalContextOption.sort_order.asc())
        )
        result = await self.db.execute(stmt)
        return list(result.scalars().all())
