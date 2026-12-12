from typing import Generic, TypeVar

from pydantic import BaseModel, Field

from diag_common.telemetry import get_request_id

T = TypeVar("T")


class ApiResult(BaseModel, Generic[T]):
    """统一接口响应契约（对齐前端 models/common.ts 的 ApiResult<T>）。"""

    code: int = 0
    message: str = "ok"
    data: T | None = None
    requestId: str | None = Field(default_factory=get_request_id)


class PageResult(BaseModel, Generic[T]):
    """统一分页契约。"""

    list: list[T]
    total: int
    current: int
    pageSize: int


def ok(data: T | None = None, message: str = "ok") -> ApiResult[T]:
    return ApiResult(code=0, message=message, data=data, requestId=get_request_id())
