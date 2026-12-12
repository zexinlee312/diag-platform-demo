from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, Integer, String
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from diag_common.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class PortalMenu(Base):
    """数据驱动菜单节点表（支持多级嵌套树 + 行为配置 + 运行时模式配置）。"""

    __tablename__ = "portal_menus"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    parent_id: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    type: Mapped[str] = mapped_column(String(16), nullable=False, default="item")
    title: Mapped[str] = mapped_column(String(128), nullable=False)
    short_title: Mapped[str | None] = mapped_column(String(32), nullable=True)
    subtitle: Mapped[str | None] = mapped_column(String(256), nullable=True)
    icon: Mapped[str | None] = mapped_column(String(256), nullable=True)
    badge: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=100)
    visible: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    default_expanded: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    required_roles: Mapped[list[str] | None] = mapped_column(JSONB, nullable=True)
    action: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    runtime: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow
    )


class PortalMeta(Base):
    """平台级元数据键值表（例如 menu_version 版本号，支持前端热更新检测）。"""

    __tablename__ = "portal_meta"

    key: Mapped[str] = mapped_column(String(64), primary_key=True)
    value: Mapped[str] = mapped_column(String(256), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow
    )
