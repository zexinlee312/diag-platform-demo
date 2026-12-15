from typing import Dict, List, Mapping, Optional
from uuid import uuid4

from pydantic import BaseModel, Field


class UserContext(BaseModel):
    """透传给主应用后端的操作人及链路追踪上下文。"""

    user_id: str = "u-admin-001"
    username: str = "platform-admin"
    roles: List[str] = Field(default_factory=lambda: ["admin"])
    request_id: Optional[str] = None

    def to_headers(self) -> Dict[str, str]:
        headers: Dict[str, str] = {
            "X-User-Id": self.user_id,
            "X-Username": self.username,
            "X-User-Roles": ",".join(self.roles),
            "X-Request-ID": self.request_id or f"sdk-{uuid4().hex[:12]}",
        }
        return headers

    @classmethod
    def from_headers(cls, headers: Mapping[str, str]) -> "UserContext":
        """从子应用后端收到的 HTTP 请求头中提取用户与链路上下文（大小写不敏感）。"""
        lowered = {k.lower(): v for k, v in headers.items()}
        raw_roles = lowered.get("x-user-roles", "")
        roles = [r.strip() for r in raw_roles.split(",") if r.strip()] if raw_roles else ["admin"]
        return cls(
            user_id=lowered.get("x-user-id") or "u-admin-001",
            username=lowered.get("x-username") or "platform-admin",
            roles=roles,
            request_id=lowered.get("x-request-id"),
        )
