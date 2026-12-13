from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class MenuBadgeSchema(BaseModel):
    text: str
    tone: Literal["info", "warn"] = "info"


class MenuActionSchema(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    type: Literal["open_tab", "open_drawer", "external_link", "dispatch_command"] = "open_tab"
    keepAlive: bool | None = None
    defaultParams: dict[str, str] | None = None
    drawerWidth: str | None = None
    url: str | None = None
    target: Literal["_blank", "_self"] | None = None
    command: str | None = None
    confirmText: str | None = None


class MenuRuntimeSchema(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    mode: Literal["builtin", "monorepo", "wujie", "iframe"]
    componentKey: str | None = None
    entry: str | None = None
    preload: bool | None = None
    syncRoute: bool | None = None
    sandbox: str | None = None


class MenuNodeSchema(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str = Field(..., min_length=1, max_length=64)
    type: Literal["group", "item"] = "item"
    title: str = Field(..., min_length=1, max_length=128)
    shortTitle: str | None = Field(default=None, max_length=32)
    subtitle: str | None = Field(default=None, max_length=256)
    icon: str | None = Field(default=None, max_length=256)
    badge: MenuBadgeSchema | None = None
    order: int = 100
    visible: bool = True
    defaultExpanded: bool = True
    requiredRoles: list[str] | None = None
    children: list[MenuNodeSchema] | None = None
    action: MenuActionSchema | None = None
    runtime: MenuRuntimeSchema | None = None


MenuNodeSchema.model_rebuild()


class MenuTreeResponse(BaseModel):
    version: str
    menus: list[MenuNodeSchema]


class ReplaceMenuTreeRequest(BaseModel):
    menus: list[MenuNodeSchema]


class ContextOptionItem(BaseModel):
    value: str
    label: str


class ContextOptionsResponse(BaseModel):
    clusters: list[ContextOptionItem]
    nodes: list[ContextOptionItem]
    timeRanges: list[ContextOptionItem]
