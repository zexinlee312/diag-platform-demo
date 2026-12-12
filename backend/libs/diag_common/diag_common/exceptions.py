from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from diag_common.schemas import ApiResult
from diag_common.telemetry import get_request_id


class AppException(Exception):
    """统一业务异常：各服务按错误码分段抛出（Portal 20xxx / Workspace 30xxx / Knowledge 40xxx）。"""

    def __init__(self, code: int, message: str, status_code: int = 400):
        self.code = code
        self.message = message
        self.status_code = status_code
        super().__init__(message)


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppException)
    async def handle_app_exception(_request: Request, exc: AppException) -> JSONResponse:
        body = ApiResult(code=exc.code, message=exc.message, data=None, requestId=get_request_id())
        return JSONResponse(status_code=exc.status_code, content=body.model_dump())

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(_request: Request, exc: RequestValidationError) -> JSONResponse:
        body = ApiResult(
            code=10422,
            message="请求参数校验失败",
            data=exc.errors(),
            requestId=get_request_id(),
        )
        return JSONResponse(status_code=422, content=body.model_dump())

    @app.exception_handler(StarletteHTTPException)
    async def handle_http_exception(_request: Request, exc: StarletteHTTPException) -> JSONResponse:
        body = ApiResult(
            code=10000 + exc.status_code,
            message=str(exc.detail),
            data=None,
            requestId=get_request_id(),
        )
        return JSONResponse(status_code=exc.status_code, content=body.model_dump())
