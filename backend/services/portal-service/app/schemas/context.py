from pydantic import BaseModel


class ContextOptionItem(BaseModel):
    value: str
    label: str


class ContextOptionsResponse(BaseModel):
    clusters: list[ContextOptionItem]
    nodes: list[ContextOptionItem]
    timeRanges: list[ContextOptionItem]
