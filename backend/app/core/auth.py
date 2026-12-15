import secrets
from typing import List, Optional

from fastapi import Header
from pydantic import BaseModel

from app.core.config import get_settings
from app.core.exceptions import AppException


class CurrentUser(BaseModel):
    user_id: str
    username: str
    roles: List[str]


class ServiceClient(BaseModel):
    app_id: Optional[str] = None
    verified: bool = False


async def get_current_user(
    x_user_id: Optional[str] = Header(default=None, alias="X-User-Id"),
    x_username: Optional[str] = Header(default=None, alias="X-Username"),
    x_user_roles: Optional[str] = Header(default=None, alias="X-User-Roles"),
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


async def get_service_client(
    x_app_id: Optional[str] = Header(default=None, alias="X-App-Id"),
    x_app_secret: Optional[str] = Header(default=None, alias="X-App-Secret"),
) -> ServiceClient:
    """校验子应用后端 S2S 服务凭据；未携带 X-App-Id 且非严格模式时允许本地前端直连调试。"""
    settings = get_settings()
    if not x_app_id:
        if settings.s2s_strict:
            raise AppException(code=10401, message="缺少服务间鉴权头 X-App-Id", status_code=401)
        return ServiceClient(app_id=None, verified=False)

    expected_secret = settings.s2s_app_secrets.get(x_app_id)
    if (
        not expected_secret
        or not x_app_secret
        or not secrets.compare_digest(x_app_secret, expected_secret)
    ):
        raise AppException(
            code=10401,
            message=f"子应用服务凭据校验失败: {x_app_id}",
            status_code=401,
        )
    return ServiceClient(app_id=x_app_id, verified=True)
