from datetime import datetime
from typing import Any, Dict, List, Literal, Optional, Tuple

from pydantic import BaseModel, ConfigDict, Field


class DataTargetSchema(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    fileId: str = Field(..., min_length=1, max_length=128)
    fileName: Optional[str] = Field(default=None, max_length=256)
    format: Optional[str] = Field(default=None, max_length=32)
    sizeBytes: Optional[int] = Field(default=None, ge=0)
    storageUri: Optional[str] = Field(default=None, max_length=512)
    checksum: Optional[str] = Field(default=None, max_length=128)


class FocusSliceSchema(BaseModel):
    rowRange: Optional[Tuple[int, int]] = None
    timeRange: Optional[Tuple[str, str]] = None
    columns: Optional[List[str]] = None
    traceId: Optional[str] = None
    highlightKeys: Optional[List[str]] = None


class FindingsSummarySchema(BaseModel):
    anomalyType: Optional[str] = None
    severity: Literal["critical", "warning", "info"] = "info"
    summary: Optional[str] = None
    suspectSamples: Optional[List[Dict[str, Any]]] = Field(default=None, max_length=500)


class HandoffContextPayloadSchema(BaseModel):
    target: DataTargetSchema
    focus: Optional[FocusSliceSchema] = None
    filters: Optional[Dict[str, Any]] = None
    findings: Optional[FindingsSummarySchema] = None
    globalContext: Optional[Dict[str, str]] = None
    extra: Optional[Dict[str, Any]] = None


class CreateHandoffRequest(BaseModel):
    sourceToolId: str = Field(..., min_length=1, max_length=64)
    targetToolId: str = Field(..., min_length=1, max_length=64)
    context: HandoffContextPayloadSchema
    ttlSeconds: int = Field(default=7 * 24 * 3600, ge=60, le=30 * 24 * 3600)


class HandoffResponse(BaseModel):
    handoffId: str
    sourceToolId: str
    targetToolId: str
    fileId: str
    fileName: Optional[str] = None
    summary: Optional[str] = None
    context: HandoffContextPayloadSchema
    createdBy: str
    createdAt: datetime
    expiresAt: datetime
