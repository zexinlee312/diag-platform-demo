from typing import Dict, List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field


class MenuBadgeSchema(BaseModel):
    text: str
    tone: Literal["info", "warn"] = "info"


class MenuActionSchema(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    type: Literal["open_tab", "open_drawer", "external_link", "dispatch_command"] = "open_tab"
    keepAlive: Optional[bool] = None
    defaultParams: Optional[Dict[str, str]] = None
    drawerWidth: Optional[str] = None
    url: Optional[str] = None
    target: Optional[Literal["_blank", "_self"]] = None
    command: Optional[str] = None
    confirmText: Optional[str] = None


class MenuRuntimeSchema(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    mode: Literal["builtin", "monorepo", "iframe"]
    componentKey: Optional[str] = None
    entry: Optional[str] = None
    preload: Optional[bool] = None
    syncRoute: Optional[bool] = None
    sandbox: Optional[str] = None


class MenuNodeSchema(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str = Field(..., min_length=1, max_length=64)
    type: Literal["group", "item"] = "item"
    title: str = Field(..., min_length=1, max_length=128)
    shortTitle: Optional[str] = Field(default=None, max_length=32)
    subtitle: Optional[str] = Field(default=None, max_length=256)
    icon: Optional[str] = Field(default=None, max_length=256)
    badge: Optional[MenuBadgeSchema] = None
    order: int = 100
    visible: bool = True
    defaultExpanded: bool = True
    requiredRoles: Optional[List[str]] = None
    children: Optional[List["MenuNodeSchema"]] = None
    action: Optional[MenuActionSchema] = None
    runtime: Optional[MenuRuntimeSchema] = None


MenuNodeSchema.model_rebuild()


class MenuTreeResponse(BaseModel):
    version: str
    menus: List[MenuNodeSchema]


class ReplaceMenuTreeRequest(BaseModel):
    menus: List[MenuNodeSchema]


class ContextOptionItem(BaseModel):
    value: str
    label: str


class ContextOptionsResponse(BaseModel):
    clusters: List[ContextOptionItem]
    nodes: List[ContextOptionItem]
    timeRanges: List[ContextOptionItem]
