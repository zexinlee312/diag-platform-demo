from typing import Any, Dict, List, Optional, Union

import httpx

from diaghub_sdk.context import UserContext
from diaghub_sdk.exceptions import DiagHubApiError, DiagHubTransportError
from diaghub_sdk.schemas import (
    ContextOptions,
    HandoffContextPayload,
    HandoffRecord,
)


def _build_headers(
    app_id: str,
    app_secret: Optional[str],
    user: Optional[UserContext],
) -> Dict[str, str]:
    headers: Dict[str, str] = {"X-App-Id": app_id}
    if app_secret:
        headers["X-App-Secret"] = app_secret
    ctx = user or UserContext()
    headers.update(ctx.to_headers())
    return headers


def _unwrap_api_result(resp: httpx.Response) -> Any:
    try:
        body = resp.json()
    except ValueError as exc:
        if resp.status_code >= 400:
            raise DiagHubApiError(
                code=10000 + resp.status_code,
                message=resp.text or f"HTTP {resp.status_code}",
                status_code=resp.status_code,
                request_id=resp.headers.get("X-Request-ID"),
            ) from exc
        raise DiagHubTransportError(f"主应用后端返回非 JSON 响应: {resp.text[:200]}") from exc

    if not isinstance(body, dict) or "code" not in body:
        if resp.status_code >= 400:
            raise DiagHubApiError(
                code=10000 + resp.status_code,
                message=str(body),
                status_code=resp.status_code,
                request_id=resp.headers.get("X-Request-ID"),
            )
        return body

    code = int(body.get("code", -1))
    request_id = body.get("requestId") or resp.headers.get("X-Request-ID")
    if resp.status_code >= 400 or code != 0:
        raise DiagHubApiError(
            code=code,
            message=str(body.get("message", "请求失败")),
            status_code=resp.status_code,
            request_id=request_id,
            detail=body.get("data"),
        )
    return body.get("data")


def _build_create_handoff_body(
    source_tool_id: str,
    target_tool_id: str,
    context: Union[HandoffContextPayload, Dict[str, Any]],
    ttl_seconds: int,
) -> Dict[str, Any]:
    validated = (
        context
        if isinstance(context, HandoffContextPayload)
        else HandoffContextPayload.model_validate(context)
    )
    return {
        "sourceToolId": source_tool_id,
        "targetToolId": target_tool_id,
        "context": validated.model_dump(exclude_none=True),
        "ttlSeconds": ttl_seconds,
    }


class _BaseClientConfig:
    def __init__(
        self,
        base_url: str,
        app_id: str,
        app_secret: Optional[str] = None,
        default_user: Optional[UserContext] = None,
        timeout: float = 10.0,
    ):
        self.base_url = base_url.rstrip("/")
        self.app_id = app_id
        self.app_secret = app_secret
        self.default_user = default_user
        self.timeout = timeout


class WorkspaceResource:
    """同步 Workspace 资源接口（跨应用分析上下文存证与读取）。"""

    def __init__(self, client: "DiagHubClient"):
        self._client = client

    def save_context(
        self,
        target_tool_id: str,
        context: Union[HandoffContextPayload, Dict[str, Any]],
        source_tool_id: Optional[str] = None,
        ttl_seconds: int = 7 * 24 * 3600,
        user: Optional[UserContext] = None,
    ) -> HandoffRecord:
        body = _build_create_handoff_body(
            source_tool_id=source_tool_id or self._client._cfg.app_id,
            target_tool_id=target_tool_id,
            context=context,
            ttl_seconds=ttl_seconds,
        )
        data = self._client._request("POST", "/api/workspace/handoffs", json=body, user=user)
        return HandoffRecord.model_validate(data)

    def get_context(
        self,
        context_id: str,
        user: Optional[UserContext] = None,
    ) -> HandoffRecord:
        data = self._client._request(
            "GET", f"/api/workspace/handoffs/{context_id}", user=user
        )
        return HandoffRecord.model_validate(data)

    def list_recent_contexts(
        self,
        limit: int = 20,
        user: Optional[UserContext] = None,
    ) -> List[HandoffRecord]:
        data = self._client._request(
            "GET", "/api/workspace/handoffs", params={"limit": limit}, user=user
        )
        return [HandoffRecord.model_validate(item) for item in (data or [])]

    def hello(self, user: Optional[UserContext] = None) -> Dict[str, Any]:
        return self._client._request("GET", "/api/workspace/hello", user=user)


class PortalResource:
    """同步 Portal 资源接口。"""

    def __init__(self, client: "DiagHubClient"):
        self._client = client

    def get_context_options(self, user: Optional[UserContext] = None) -> ContextOptions:
        data = self._client._request("GET", "/api/portal/context/options", user=user)
        return ContextOptions.model_validate(data)


class DiagHubClient:
    """DiagHub 同步后端 SDK 客户端（Python 3.9+）。"""

    def __init__(
        self,
        base_url: str = "http://127.0.0.1:8000",
        app_id: str = "tool-inspector",
        app_secret: Optional[str] = None,
        default_user: Optional[UserContext] = None,
        timeout: float = 10.0,
    ):
        self._cfg = _BaseClientConfig(
            base_url=base_url,
            app_id=app_id,
            app_secret=app_secret,
            default_user=default_user,
            timeout=timeout,
        )
        self._http = httpx.Client(base_url=self._cfg.base_url, timeout=self._cfg.timeout)
        self.workspace = WorkspaceResource(self)
        self.portal = PortalResource(self)

    def __enter__(self) -> "DiagHubClient":
        return self

    def __exit__(self, *_args: Any) -> None:
        self.close()

    def close(self) -> None:
        self._http.close()

    def _request(
        self,
        method: str,
        path: str,
        json: Any = None,
        params: Optional[Dict[str, Any]] = None,
        user: Optional[UserContext] = None,
    ) -> Any:
        headers = _build_headers(
            app_id=self._cfg.app_id,
            app_secret=self._cfg.app_secret,
            user=user or self._cfg.default_user,
        )
        try:
            resp = self._http.request(method, path, json=json, params=params, headers=headers)
        except httpx.HTTPError as exc:
            raise DiagHubTransportError(f"调用主应用后端失败 ({method} {path}): {exc}") from exc
        return _unwrap_api_result(resp)

    def health(self) -> Dict[str, Any]:
        return self._request("GET", "/api/health")


class AsyncWorkspaceResource:
    """异步 Workspace 资源接口（适用于 FastAPI 等异步子应用后端）。"""

    def __init__(self, client: "AsyncDiagHubClient"):
        self._client = client

    async def save_context(
        self,
        target_tool_id: str,
        context: Union[HandoffContextPayload, Dict[str, Any]],
        source_tool_id: Optional[str] = None,
        ttl_seconds: int = 7 * 24 * 3600,
        user: Optional[UserContext] = None,
    ) -> HandoffRecord:
        body = _build_create_handoff_body(
            source_tool_id=source_tool_id or self._client._cfg.app_id,
            target_tool_id=target_tool_id,
            context=context,
            ttl_seconds=ttl_seconds,
        )
        data = await self._client._request(
            "POST", "/api/workspace/handoffs", json=body, user=user
        )
        return HandoffRecord.model_validate(data)

    async def get_context(
        self,
        context_id: str,
        user: Optional[UserContext] = None,
    ) -> HandoffRecord:
        data = await self._client._request(
            "GET", f"/api/workspace/handoffs/{context_id}", user=user
        )
        return HandoffRecord.model_validate(data)

    async def list_recent_contexts(
        self,
        limit: int = 20,
        user: Optional[UserContext] = None,
    ) -> List[HandoffRecord]:
        data = await self._client._request(
            "GET", "/api/workspace/handoffs", params={"limit": limit}, user=user
        )
        return [HandoffRecord.model_validate(item) for item in (data or [])]

    async def hello(self, user: Optional[UserContext] = None) -> Dict[str, Any]:
        return await self._client._request("GET", "/api/workspace/hello", user=user)


class AsyncPortalResource:
    """异步 Portal 资源接口。"""

    def __init__(self, client: "AsyncDiagHubClient"):
        self._client = client

    async def get_context_options(self, user: Optional[UserContext] = None) -> ContextOptions:
        data = await self._client._request("GET", "/api/portal/context/options", user=user)
        return ContextOptions.model_validate(data)


class AsyncDiagHubClient:
    """DiagHub 异步后端 SDK 客户端（Python 3.9+）。"""

    def __init__(
        self,
        base_url: str = "http://127.0.0.1:8000",
        app_id: str = "tool-inspector",
        app_secret: Optional[str] = None,
        default_user: Optional[UserContext] = None,
        timeout: float = 10.0,
    ):
        self._cfg = _BaseClientConfig(
            base_url=base_url,
            app_id=app_id,
            app_secret=app_secret,
            default_user=default_user,
            timeout=timeout,
        )
        self._http = httpx.AsyncClient(base_url=self._cfg.base_url, timeout=self._cfg.timeout)
        self.workspace = AsyncWorkspaceResource(self)
        self.portal = AsyncPortalResource(self)

    async def __aenter__(self) -> "AsyncDiagHubClient":
        return self

    async def __aexit__(self, *_args: Any) -> None:
        await self.aclose()

    async def aclose(self) -> None:
        await self._http.aclose()

    async def _request(
        self,
        method: str,
        path: str,
        json: Any = None,
        params: Optional[Dict[str, Any]] = None,
        user: Optional[UserContext] = None,
    ) -> Any:
        headers = _build_headers(
            app_id=self._cfg.app_id,
            app_secret=self._cfg.app_secret,
            user=user or self._cfg.default_user,
        )
        try:
            resp = await self._http.request(
                method, path, json=json, params=params, headers=headers
            )
        except httpx.HTTPError as exc:
            raise DiagHubTransportError(f"调用主应用后端失败 ({method} {path}): {exc}") from exc
        return _unwrap_api_result(resp)

    async def health(self) -> Dict[str, Any]:
        return await self._request("GET", "/api/health")
