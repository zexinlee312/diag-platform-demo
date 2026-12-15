from datetime import datetime
from typing import Any, Dict, List, Literal, Optional, Tuple

from pydantic import BaseModel, ConfigDict, Field


class DataTarget(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    fileId: str = Field(..., min_length=1, max_length=128)
    fileName: Optional[str] = Field(default=None, max_length=256)
    format: Optional[str] = Field(default=None, max_length=32)
    sizeBytes: Optional[int] = Field(default=None, ge=0)
    storageUri: Optional[str] = Field(default=None, max_length=512)
    checksum: Optional[str] = Field(default=None, max_length=128)


class FocusSlice(BaseModel):
    rowRange: Optional[Tuple[int, int]] = None
    timeRange: Optional[Tuple[str, str]] = None
    columns: Optional[List[str]] = None
    traceId: Optional[str] = None
    highlightKeys: Optional[List[str]] = None


class FindingsSummary(BaseModel):
    anomalyType: Optional[str] = None
    severity: Literal["critical", "warning", "info"] = "info"
    summary: Optional[str] = None
    suspectSamples: Optional[List[Dict[str, Any]]] = Field(default=None, max_length=500)


class HandoffContextPayload(BaseModel):
    target: DataTarget
    focus: Optional[FocusSlice] = None
    filters: Optional[Dict[str, Any]] = None
    findings: Optional[FindingsSummary] = None
    globalContext: Optional[Dict[str, str]] = None
    extra: Optional[Dict[str, Any]] = None


class HandoffRecord(BaseModel):
    handoffId: str
    sourceToolId: str
    targetToolId: str
    fileId: str
    fileName: Optional[str] = None
    summary: Optional[str] = None
    context: HandoffContextPayload
    createdBy: str
    createdAt: datetime
    expiresAt: datetime


class ContextOptionItem(BaseModel):
    value: str
    label: str


class ContextOptions(BaseModel):
    clusters: List[ContextOptionItem]
    nodes: List[ContextOptionItem]
    timeRanges: List[ContextOptionItem]
