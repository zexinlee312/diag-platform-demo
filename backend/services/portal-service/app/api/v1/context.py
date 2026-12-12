from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from diag_common.schemas import ApiResult, ok
from app.db.session import get_db
from app.repositories.context_repo import ContextRepository
from app.schemas.context import ContextOptionItem, ContextOptionsResponse

router = APIRouter(prefix="/context", tags=["context"])


@router.get("/options", response_model=ApiResult[ContextOptionsResponse])
async def get_context_options(
    db: AsyncSession = Depends(get_db),
) -> ApiResult[ContextOptionsResponse]:
    """返回顶栏诊断上下文可选字典（集群 / 节点 / 时间窗）。"""
    repo = ContextRepository(db)
    rows = await repo.list_enabled()

    clusters: list[ContextOptionItem] = []
    nodes: list[ContextOptionItem] = []
    time_ranges: list[ContextOptionItem] = []

    for row in rows:
        item = ContextOptionItem(value=row.value, label=row.label)
        if row.category == "cluster":
            clusters.append(item)
        elif row.category == "node":
            nodes.append(item)
        elif row.category == "time_range":
            time_ranges.append(item)

    return ok(ContextOptionsResponse(clusters=clusters, nodes=nodes, timeRanges=time_ranges))
