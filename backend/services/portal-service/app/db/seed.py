from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.context import DiagContextOption
from app.models.menu import PortalMenu, PortalMeta
from app.repositories.menu_repo import MENU_VERSION_KEY

INITIAL_MENU_SEED: list[dict] = [
    {
        "id": "overview",
        "parent_id": None,
        "type": "item",
        "title": "应用中心概览",
        "short_title": "概览",
        "subtitle": "M3 数据驱动架构 · PostgreSQL",
        "icon": "layout-dashboard",
        "sort_order": 1,
        "visible": True,
        "default_expanded": True,
        "action": {"type": "open_tab", "keepAlive": True},
        "runtime": {"mode": "builtin", "componentKey": "overview"},
    },
    {
        "id": "tool-health",
        "parent_id": None,
        "type": "item",
        "title": "节点健康体检",
        "short_title": "体检",
        "subtitle": "Monorepo 子包 (懒加载)",
        "icon": "heart-pulse",
        "badge": {"text": "NEW", "tone": "info"},
        "sort_order": 2,
        "visible": True,
        "default_expanded": True,
        "action": {"type": "open_tab", "keepAlive": True, "defaultParams": {"autoScan": "1"}},
        "runtime": {"mode": "monorepo", "componentKey": "tool-health"},
    },
    {
        "id": "tool-log",
        "parent_id": None,
        "type": "item",
        "title": "日志检索诊断",
        "short_title": "日志",
        "subtitle": "Vue 3 · Wujie 微前端",
        "icon": "file-search",
        "sort_order": 3,
        "visible": True,
        "default_expanded": True,
        "action": {"type": "open_tab", "keepAlive": True},
        "runtime": {
            "mode": "wujie",
            "entry": "/micro/tool-log/",
            "preload": True,
            "syncRoute": False,
        },
    },
    {
        "id": "tool-metrics",
        "parent_id": None,
        "type": "item",
        "title": "链路与指标诊断",
        "short_title": "链路",
        "subtitle": "React 18 · Wujie 微前端",
        "icon": "git-branch",
        "sort_order": 4,
        "visible": True,
        "default_expanded": True,
        "action": {"type": "open_tab", "keepAlive": True},
        "runtime": {
            "mode": "wujie",
            "entry": "/micro/tool-metrics/",
            "preload": False,
            "syncRoute": False,
        },
    },
    {
        "id": "group-ops",
        "parent_id": None,
        "type": "group",
        "title": "运维与外部集成",
        "short_title": "集成",
        "icon": "folder",
        "sort_order": 10,
        "visible": True,
        "default_expanded": True,
    },
    {
        "id": "tool-terminal",
        "parent_id": "group-ops",
        "type": "item",
        "title": "Web 诊断终端",
        "short_title": "终端",
        "subtitle": "右侧抽屉 · iframe",
        "icon": "terminal",
        "badge": {"text": "抽屉", "tone": "warn"},
        "sort_order": 1,
        "visible": True,
        "default_expanded": True,
        "action": {"type": "open_drawer", "drawerWidth": "640px"},
        "runtime": {
            "mode": "iframe",
            "entry": "/embed/tool-terminal/?node={{node}}",
            "sandbox": "allow-scripts allow-same-origin allow-forms",
        },
    },
    {
        "id": "group-ops-sub",
        "parent_id": "group-ops",
        "type": "group",
        "title": "运维脚本与外链",
        "short_title": "脚本",
        "icon": "box",
        "sort_order": 2,
        "visible": True,
        "default_expanded": True,
    },
    {
        "id": "cmd-snapshot",
        "parent_id": "group-ops-sub",
        "type": "item",
        "title": "一键采集节点快照",
        "short_title": "快照",
        "subtitle": "dispatch_command",
        "icon": "camera",
        "sort_order": 1,
        "visible": True,
        "default_expanded": True,
        "action": {
            "type": "dispatch_command",
            "command": "capture_snapshot",
            "confirmText": "确认对当前选中节点采集完整诊断快照？",
        },
    },
    {
        "id": "ext-runbook",
        "parent_id": "group-ops-sub",
        "type": "item",
        "title": "排障手册 (外链)",
        "short_title": "手册",
        "subtitle": "external_link + 变量插值",
        "icon": "external-link",
        "sort_order": 2,
        "visible": True,
        "default_expanded": True,
        "action": {
            "type": "external_link",
            "url": "https://example.com/runbook?cluster={{cluster}}&node={{node}}",
            "target": "_blank",
        },
    },
]

INITIAL_CONTEXT_SEED: list[dict] = [
    {"category": "cluster", "value": "prod-cn-east-01", "label": "prod-cn-east-01", "sort_order": 1},
    {"category": "cluster", "value": "prod-us-west-02", "label": "prod-us-west-02", "sort_order": 2},
    {"category": "cluster", "value": "staging-canary", "label": "staging-canary", "sort_order": 3},
    {"category": "node", "value": "node-k8s-worker-04", "label": "node-k8s-worker-04", "sort_order": 1},
    {"category": "node", "value": "node-k8s-worker-09", "label": "node-k8s-worker-09", "sort_order": 2},
    {"category": "node", "value": "node-redis-master-01", "label": "node-redis-master-01", "sort_order": 3},
    {"category": "time_range", "value": "15m", "label": "最近 15 分钟", "sort_order": 1},
    {"category": "time_range", "value": "1h", "label": "最近 1 小时", "sort_order": 2},
    {"category": "time_range", "value": "6h", "label": "最近 6 小时", "sort_order": 3},
]


def build_seed_menu_models() -> list[PortalMenu]:
    return [PortalMenu(**item) for item in INITIAL_MENU_SEED]


async def seed_initial_data(db: AsyncSession) -> None:
    """幂等初始化：表为空时写入默认菜单树与诊断上下文选项。"""
    menu_count = await db.scalar(select(func.count()).select_from(PortalMenu))
    if not menu_count:
        db.add_all(build_seed_menu_models())
        db.add(PortalMeta(key=MENU_VERSION_KEY, value="pg-1.0.0"))

    ctx_count = await db.scalar(select(func.count()).select_from(DiagContextOption))
    if not ctx_count:
        db.add_all([DiagContextOption(**item) for item in INITIAL_CONTEXT_SEED])

    await db.commit()
