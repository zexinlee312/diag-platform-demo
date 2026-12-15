from typing import Any, Dict, List

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.portal.models import PortalContextOption, PortalMenu, PortalMeta
from app.modules.portal.repository import MENU_VERSION_KEY

INITIAL_MENU_SEED: List[Dict[str, Any]] = [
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
        "id": "tool-inspector",
        "parent_id": None,
        "type": "item",
        "title": "JSON 时序分析台 A",
        "short_title": "时序A",
        "subtitle": "JSON 文件解析 & 折线绘图 · iframe A",
        "icon": "file-search",
        "badge": {"text": "JSON-A", "tone": "info"},
        "sort_order": 3,
        "visible": True,
        "default_expanded": True,
        "action": {"type": "open_tab", "keepAlive": True},
        "runtime": {
            "mode": "iframe",
            "entry": "/embed/tool-inspector/?node={{node}}",
            "sandbox": "allow-scripts allow-same-origin allow-forms",
        },
    },
    {
        "id": "group-ops",
        "parent_id": None,
        "type": "group",
        "title": "分析协同与扩展",
        "short_title": "协同",
        "icon": "folder",
        "sort_order": 10,
        "visible": True,
        "default_expanded": True,
    },
    {
        "id": "tool-terminal",
        "parent_id": "group-ops",
        "type": "item",
        "title": "JSON 分布分析台 B",
        "short_title": "分布B",
        "subtitle": "JSON 阈值分布绘图 · iframe B",
        "icon": "sliders",
        "badge": {"text": "JSON-B", "tone": "info"},
        "sort_order": 1,
        "visible": True,
        "default_expanded": True,
        "action": {"type": "open_tab", "keepAlive": True},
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
    *[
        {
            "id": f"ext-tool-{idx + 1:02d}",
            "parent_id": None,
            "type": "item",
            "title": title,
            "short_title": short_title,
            "subtitle": "外部集成工具 (外链)",
            "icon": icon,
            "sort_order": 20 + idx,
            "visible": True,
            "default_expanded": True,
            "action": {
                "type": "external_link",
                "url": f"https://example.com/tools/{slug}?cluster={{{{cluster}}}}&node={{{{node}}}}",
                "target": "_blank",
            },
        }
        for idx, (slug, title, short_title, icon) in enumerate(
            [
                ("cluster-monitor", "集群监控大盘", "监控", "layout-dashboard"),
                ("service-topology", "服务拓扑视图", "拓扑", "git-branch"),
                ("alert-center", "告警规则中心", "告警", "heart-pulse"),
                ("slow-sql", "慢 SQL 诊断台", "慢SQL", "file-search"),
                ("jvm-profile", "内存与 GC 画像", "内存", "cpu"),
                ("packet-probe", "网络丢包探测", "网络", "connection"),
                ("storage-iops", "存储 IOPS 分析", "存储", "box"),
                ("k8s-scheduler", "调度事件审计", "调度", "sliders"),
                ("config-diff", "配置变更追踪", "变更", "camera"),
                ("capacity-plan", "容量趋势评估", "容量", "terminal"),
                ("traffic-replay", "压测流量回放", "压测", "external-link"),
                ("audit-trail", "平台操作审计", "审计", "folder"),
            ]
        )
    ],
]

INITIAL_CONTEXT_SEED: List[Dict[str, Any]] = [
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


def build_seed_menu_models() -> List[PortalMenu]:
    return [PortalMenu(**item) for item in INITIAL_MENU_SEED]


async def seed_portal_data(db: AsyncSession) -> None:
    """幂等初始化：表为空时写入默认菜单树与诊断上下文选项。"""
    menu_count = await db.scalar(select(func.count()).select_from(PortalMenu))
    if not menu_count:
        db.add_all(build_seed_menu_models())
        db.add(PortalMeta(key=MENU_VERSION_KEY, value="pg-1.0.0"))

    ctx_count = await db.scalar(select(func.count()).select_from(PortalContextOption))
    if not ctx_count:
        db.add_all([PortalContextOption(**item) for item in INITIAL_CONTEXT_SEED])

    await db.commit()
