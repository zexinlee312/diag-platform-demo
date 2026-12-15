import os
from typing import Any, Dict, List, Optional

from diaghub_sdk import (
    AsyncDiagHubClient,
    DataTarget,
    DiagHubApiError,
    FindingsSummary,
    FocusSlice,
    HandoffContextPayload,
    UserContext,
)
from fastapi import FastAPI, HTTPException, Request
from pydantic import BaseModel, Field

DIAGHUB_BASE_URL = os.getenv("DIAGHUB_BASE_URL", "http://127.0.0.1:8000")
TOOL_A_ID = os.getenv("SUBAPP_A_ID", "tool-inspector")
TOOL_A_SECRET = os.getenv("SUBAPP_A_SECRET", "dev-secret-inspector")
TOOL_B_ID = os.getenv("SUBAPP_B_ID", "tool-terminal")
TOOL_B_SECRET = os.getenv("SUBAPP_B_SECRET", "dev-secret-terminal")

# 模拟仅存在于子应用 A 后端的原始数据文件与内部存储元数据（前端无权/无法完整持有）
_BACKEND_INTERNAL_DATASETS: Dict[str, Dict[str, Any]] = {
    "node-k8s-worker-04-latency.json": {
        "fileName": "node-k8s-worker-04-latency.json",
        "format": "json",
        "sizeBytes": 4281904,
        "storageUri": "s3://diag-internal-bucket/2026-12-15/node-k8s-worker-04-latency.json",
        "checksum": "sha256:9f86d081884c7d659a2feaa0c55ad015",
        "rowRange": (140, 220),
        "timeRange": ("2026-12-15T07:30:00Z", "2026-12-15T07:45:00Z"),
        "traceId": "trace-backend-9921a",
        "samples": [
            {"ts": "07:35:10", "latency_ms": 118, "cpu_pct": 64.2},
            {"ts": "07:38:40", "latency_ms": 486, "cpu_pct": 93.8},
            {"ts": "07:39:05", "latency_ms": 512, "cpu_pct": 95.1},
            {"ts": "07:41:20", "latency_ms": 164, "cpu_pct": 68.0},
        ],
    }
}


class AnalyzeHandoffRequest(BaseModel):
    """子应用 A 前端传给 A 后端的轻量交互意图。"""

    fileId: str = Field(default="node-k8s-worker-04-latency.json", min_length=1)
    targetToolId: str = Field(default="tool-terminal", min_length=1)
    thresholdMs: int = Field(default=300, ge=1)
    cluster: str = "prod-cn-east-01"
    node: str = "node-k8s-worker-04"


app = FastAPI(
    title="DiagHub SubApp Backend Demo (Python 3.9+)",
    description="轻量化子应用后端 Demo：验证子应用后端组装完整上下文并调用 diaghub-sdk 与主应用交互",
    version="0.1.0",
)


@app.get("/subapp/health")
async def subapp_health() -> Dict[str, Any]:
    async with AsyncDiagHubClient(
        base_url=DIAGHUB_BASE_URL,
        app_id=TOOL_A_ID,
        app_secret=TOOL_A_SECRET,
    ) as client:
        main_health = await client.health()
    return {
        "subapp": "subapp-backend-demo",
        "status": "ok",
        "mainBackend": main_health,
    }


@app.get("/subapp/context-options")
async def get_portal_context_options(request: Request) -> Dict[str, Any]:
    user = UserContext.from_headers(request.headers)
    async with AsyncDiagHubClient(
        base_url=DIAGHUB_BASE_URL,
        app_id=TOOL_A_ID,
        app_secret=TOOL_A_SECRET,
        default_user=user,
    ) as client:
        options = await client.portal.get_context_options()
    return options.model_dump()


@app.post("/subapp-a/analyze-and-handoff")
async def subapp_a_analyze_and_handoff(
    payload: AnalyzeHandoffRequest,
    request: Request,
) -> Dict[str, Any]:
    """
    模拟子应用 A 后端核心流程：
    1. 接收前端轻量交互参数；
    2. 在后端读取完整数据与敏感存储定位信息，计算异常样本；
    3. 调用 diaghub-sdk 将完整上下文保存到主应用后端并拿回 contextId。
    """
    dataset = _BACKEND_INTERNAL_DATASETS.get(payload.fileId)
    if not dataset:
        raise HTTPException(status_code=404, detail=f"未找到后端数据集: {payload.fileId}")

    suspects: List[Dict[str, Any]] = [
        item for item in dataset["samples"] if item["latency_ms"] >= payload.thresholdMs
    ]
    user = UserContext.from_headers(request.headers)

    full_context = HandoffContextPayload(
        target=DataTarget(
            fileId=payload.fileId,
            fileName=dataset["fileName"],
            format=dataset["format"],
            sizeBytes=dataset["sizeBytes"],
            storageUri=dataset["storageUri"],
            checksum=dataset["checksum"],
        ),
        focus=FocusSlice(
            rowRange=dataset["rowRange"],
            timeRange=dataset["timeRange"],
            columns=["latency_ms", "cpu_pct"],
            traceId=dataset["traceId"],
            highlightKeys=[s["ts"] for s in suspects],
        ),
        filters={"thresholdMs": payload.thresholdMs},
        findings=FindingsSummary(
            anomalyType="latency_spike",
            severity="warning" if suspects else "info",
            summary=f"后端检测到 {len(suspects)} 个超出 {payload.thresholdMs}ms 阈值的采样点",
            suspectSamples=suspects,
        ),
        globalContext={"cluster": payload.cluster, "node": payload.node},
        extra={"generatedBy": "subapp-a-backend", "totalSamples": len(dataset["samples"])},
    )

    try:
        async with AsyncDiagHubClient(
            base_url=DIAGHUB_BASE_URL,
            app_id=TOOL_A_ID,
            app_secret=TOOL_A_SECRET,
            default_user=user,
        ) as client:
            saved = await client.workspace.save_context(
                target_tool_id=payload.targetToolId,
                context=full_context,
            )
    except DiagHubApiError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail={"code": exc.code, "message": exc.message, "requestId": exc.request_id},
        ) from exc

    return {
        "contextId": saved.handoffId,
        "targetToolId": saved.targetToolId,
        "expiresAt": saved.expiresAt.isoformat(),
        "summary": saved.summary,
    }


@app.get("/subapp-b/restore/{context_id}")
async def subapp_b_restore_context(
    context_id: str,
    request: Request,
) -> Dict[str, Any]:
    """
    模拟子应用 B 后端核心流程：
    1. 接收前端传来的短句柄 contextId；
    2. 使用 B 服务自身凭据调用 diaghub-sdk 向主应用拉取完整上下文；
    3. 基于还原出的存储 URI、阈值与异常样本执行二次服务端分析并返回前端。
    """
    user = UserContext.from_headers(request.headers)
    try:
        async with AsyncDiagHubClient(
            base_url=DIAGHUB_BASE_URL,
            app_id=TOOL_B_ID,
            app_secret=TOOL_B_SECRET,
            default_user=user,
        ) as client:
            record = await client.workspace.get_context(context_id)
    except DiagHubApiError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail={"code": exc.code, "message": exc.message, "requestId": exc.request_id},
        ) from exc

    samples = (record.context.findings.suspectSamples if record.context.findings else None) or []
    max_latency: Optional[int] = max((int(s.get("latency_ms", 0)) for s in samples), default=None)
    return {
        "contextId": record.handoffId,
        "restoredBy": TOOL_B_ID,
        "sourceToolId": record.sourceToolId,
        "storageUri": record.context.target.storageUri,
        "filters": record.context.filters,
        "anomalySummary": record.summary,
        "suspectCount": len(samples),
        "maxSuspectLatencyMs": max_latency,
        "globalContext": record.context.globalContext,
    }
