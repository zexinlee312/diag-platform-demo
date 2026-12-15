from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field


class DataTarget(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    fileId: str = Field(..., min_length=1, max_length=128)
    fileName: str | None = Field(default=None, max_length=256)
    format: str | None = Field(default=None, max_length=32)
    sizeBytes: int | None = Field(default=None, ge=0)
    storageUri: str | None = Field(default=None, max_length=512)
    checksum: str | None = Field(default=None, max_length=128)


class FocusSlice(BaseModel):
    rowRange: tuple[int, int] | None = None
    timeRange: tuple[str, str] | None = None
    columns: list[str] | None = None
    traceId: str | None = None
    highlightKeys: list[str] | None = None


class FindingsSummary(BaseModel):
    anomalyType: str | None = None
    severity: Literal["critical", "warning", "info"] = "info"
    summary: str | None = None
    suspectSamples: list[dict[str, Any]] | None = Field(default=None, max_length=500)


class HandoffContextPayload(BaseModel):
    target: DataTarget
    focus: FocusSlice | None = None
    filters: dict[str, Any] | None = None
    findings: FindingsSummary | None = None
    globalContext: dict[str, str] | None = None
    extra: dict[str, Any] | None = None


class HandoffRecord(BaseModel):
    handoffId: str
    sourceToolId: str
    targetToolId: str
    fileId: str
    fileName: str | None = None
    summary: str | None = None
    context: HandoffContextPayload
    createdBy: str
    createdAt: datetime
    expiresAt: datetime


class ContextOptionItem(BaseModel):
    value: str
    label: str


class ContextOptions(BaseModel):
    clusters: list[ContextOptionItem]
    nodes: list[ContextOptionItem]
    timeRanges: list[ContextOptionItem]
