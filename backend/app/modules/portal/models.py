from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy import Boolean, DateTime, Integer, String
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class PortalMenu(Base):
    """数据驱动菜单节点表（支持多级嵌套树 + 行为配置 + 运行时模式配置）。"""

    __tablename__ = "portal_menus"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    parent_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    type: Mapped[str] = mapped_column(String(16), nullable=False, default="item")
    title: Mapped[str] = mapped_column(String(128), nullable=False)
    short_title: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    subtitle: Mapped[Optional[str]] = mapped_column(String(256), nullable=True)
    icon: Mapped[Optional[str]] = mapped_column(String(256), nullable=True)
    badge: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSONB, nullable=True)
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=100)
    visible: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    default_expanded: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    required_roles: Mapped[Optional[List[str]]] = mapped_column(JSONB, nullable=True)
    action: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSONB, nullable=True)
    runtime: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSONB, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow
    )


class PortalMeta(Base):
    """平台级元数据键值表（如 menu_version 版本号，供前端热更新检测）。"""

    __tablename__ = "portal_meta"

    key: Mapped[str] = mapped_column(String(64), primary_key=True)
    value: Mapped[str] = mapped_column(String(256), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow
    )


class PortalContextOption(Base):
    """全局诊断上下文选项字典表（供顶栏集群/节点/时间窗筛选器动态加载）。"""

    __tablename__ = "portal_context_options"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    category: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    value: Mapped[str] = mapped_column(String(128), nullable=False)
    label: Mapped[str] = mapped_column(String(128), nullable=False)
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=100)
    enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
