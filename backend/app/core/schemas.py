from typing import Generic, List, Optional, TypeVar

from pydantic import BaseModel, Field

from app.core.telemetry import get_request_id

T = TypeVar("T")


class ApiResult(BaseModel, Generic[T]):
    """统一接口响应契约（对齐前端 ApiResult<T>）。"""

    code: int = 0
    message: str = "ok"
    data: Optional[T] = None
    requestId: Optional[str] = Field(default_factory=get_request_id)


class PageResult(BaseModel, Generic[T]):
    """统一分页契约。"""

    list: List[T]
    total: int
    current: int
    pageSize: int


def ok(data: Optional[T] = None, message: str = "ok") -> ApiResult[T]:
    return ApiResult(code=0, message=message, data=data, requestId=get_request_id())
