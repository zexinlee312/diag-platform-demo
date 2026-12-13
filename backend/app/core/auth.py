from fastapi import Header
from pydantic import BaseModel


class CurrentUser(BaseModel):
    user_id: str
    username: str
    roles: list[str]


async def get_current_user(
    x_user_id: str | None = Header(default=None, alias="X-User-Id"),
    x_username: str | None = Header(default=None, alias="X-Username"),
    x_user_roles: str | None = Header(default=None, alias="X-User-Roles"),
) -> CurrentUser:
    """从网关透传 Header 解析当前用户，本地调试默认降级为管理员。"""
    roles = (
        [r.strip() for r in x_user_roles.split(",") if r.strip()]
        if x_user_roles
        else ["admin"]
    )
    return CurrentUser(
        user_id=x_user_id or "u-admin-001",
        username=x_username or "platform-admin",
        roles=roles,
    )
