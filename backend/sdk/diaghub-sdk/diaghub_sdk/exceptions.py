from typing import Any, Optional


class DiagHubError(Exception):
    """DiagHub SDK 基础异常。"""


class DiagHubTransportError(DiagHubError):
    """网络通信、超时或响应格式异常。"""


class DiagHubApiError(DiagHubError):
    """主应用后端返回的业务异常（对应 ApiResult 非 0 错误码或 HTTP 4xx/5xx）。"""

    def __init__(
        self,
        code: int,
        message: str,
        status_code: int = 400,
        request_id: Optional[str] = None,
        detail: Any = None,
    ):
        self.code = code
        self.message = message
        self.status_code = status_code
        self.request_id = request_id
        self.detail = detail
        super().__init__(
            f"[DiagHubApiError] code={code} status={status_code} "
            f"requestId={request_id or '-'} message={message}"
        )
