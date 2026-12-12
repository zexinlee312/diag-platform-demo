from contextvars import ContextVar
from uuid import uuid4

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response

_request_id_ctx: ContextVar[str | None] = ContextVar("request_id", default=None)


def get_request_id() -> str | None:
    return _request_id_ctx.get()


class RequestIDMiddleware(BaseHTTPMiddleware):
    """读取网关透传的 X-Request-ID（缺失时自动生成），并写入响应头便于全链路排查。"""

    header_name = "X-Request-ID"

    async def dispatch(self, request: Request, call_next) -> Response:
        req_id = request.headers.get(self.header_name) or f"req-{uuid4().hex[:12]}"
        token = _request_id_ctx.set(req_id)
        try:
            response = await call_next(request)
            response.headers[self.header_name] = req_id
            return response
        finally:
            _request_id_ctx.reset(token)
