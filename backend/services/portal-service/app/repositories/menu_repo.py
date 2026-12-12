from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.menu import PortalMenu, PortalMeta

MENU_VERSION_KEY = "menu_version"


class MenuRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def list_all(self) -> list[PortalMenu]:
        stmt = select(PortalMenu).order_by(PortalMenu.sort_order.asc(), PortalMenu.id.asc())
        result = await self.db.execute(stmt)
        return list(result.scalars().all())

    async def get_by_id(self, menu_id: str) -> PortalMenu | None:
        return await self.db.get(PortalMenu, menu_id)

    async def get_version(self) -> str:
        meta = await self.db.get(PortalMeta, MENU_VERSION_KEY)
        return meta.value if meta else "v1"

    async def set_version(self, version: str) -> None:
        meta = await self.db.get(PortalMeta, MENU_VERSION_KEY)
        if meta:
            meta.value = version
        else:
            self.db.add(PortalMeta(key=MENU_VERSION_KEY, value=version))

    async def replace_all(self, rows: list[PortalMenu], next_version: str) -> None:
        await self.db.execute(delete(PortalMenu))
        self.db.add_all(rows)
        await self.set_version(next_version)
        await self.db.commit()

    async def upsert_node(self, node: PortalMenu, next_version: str) -> PortalMenu:
        merged = await self.db.merge(node)
        await self.set_version(next_version)
        await self.db.commit()
        return merged

    async def delete_node_and_descendants(self, menu_id: str, next_version: str) -> int:
        all_rows = await self.list_all()
        children_map: dict[str | None, list[str]] = {}
        for row in all_rows:
            children_map.setdefault(row.parent_id, []).append(row.id)

        to_delete: set[str] = set()
        stack = [menu_id]
        while stack:
            curr = stack.pop()
            if curr in to_delete:
                continue
            to_delete.add(curr)
            stack.extend(children_map.get(curr, []))

        stmt = delete(PortalMenu).where(PortalMenu.id.in_(to_delete))
        result = await self.db.execute(stmt)
        await self.set_version(next_version)
        await self.db.commit()
        return result.rowcount or 0
