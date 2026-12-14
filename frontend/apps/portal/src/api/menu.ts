import type { BreadcrumbItem, MenuNode, MenuPayload } from '@/models/menu';

interface ApiResult<T> {
  code: number;
  message: string;
  data: T;
  requestId?: string | null;
}

export interface ContextOptionItem {
  value: string;
  label: string;
}

export interface ContextOptionsPayload {
  clusters: ContextOptionItem[];
  nodes: ContextOptionItem[];
  timeRanges: ContextOptionItem[];
}

/**
 * 兜底默认菜单：仅在后端 PortalService 未启动时用于前端离线开发降级
 */
export const DEFAULT_MOCK_MENU_PAYLOAD: MenuPayload = {
  version: 'offline-fallback',
  menus: [
    {
      id: 'overview',
      type: 'item',
      title: '应用中心概览',
      shortTitle: '概览',
      subtitle: 'M3 数据驱动架构 (离线兜底)',
      icon: 'layout-dashboard',
      order: 1,
      visible: true,
      action: { type: 'open_tab', keepAlive: true },
      runtime: { mode: 'builtin', componentKey: 'overview' },
    },
    {
      id: 'tool-health',
      type: 'item',
      title: '节点健康体检',
      shortTitle: '体检',
      subtitle: 'Monorepo 子包 (懒加载)',
      icon: 'heart-pulse',
      badge: { text: 'NEW', tone: 'info' },
      order: 2,
      visible: true,
      action: { type: 'open_tab', keepAlive: true, defaultParams: { autoScan: '1' } },
      runtime: { mode: 'monorepo', componentKey: 'tool-health' },
    },
    {
      id: 'tool-inspector',
      type: 'item',
      title: 'JSON 时序分析台 A',
      shortTitle: '时序A',
      subtitle: 'JSON 文件解析 & 折线绘图 · iframe A',
      icon: 'file-search',
      badge: { text: 'JSON-A', tone: 'info' },
      order: 3,
      visible: true,
      action: { type: 'open_tab', keepAlive: true },
      runtime: {
        mode: 'iframe',
        entry: '/embed/tool-inspector/?node={{node}}',
        sandbox: 'allow-scripts allow-same-origin allow-forms',
      },
    },
    {
      id: 'group-ops',
      type: 'group',
      title: '分析协同与扩展',
      shortTitle: '协同',
      icon: 'folder',
      order: 10,
      defaultExpanded: true,
      children: [
        {
          id: 'tool-terminal',
          type: 'item',
          title: 'JSON 分布分析台 B',
          shortTitle: '分布B',
          subtitle: 'JSON 阈值分布绘图 · iframe B',
          icon: 'sliders',
          badge: { text: 'JSON-B', tone: 'info' },
          order: 1,
          visible: true,
          action: { type: 'open_tab', keepAlive: true },
          runtime: {
            mode: 'iframe',
            entry: '/embed/tool-terminal/?node={{node}}',
            sandbox: 'allow-scripts allow-same-origin allow-forms',
          },
        },
        {
          id: 'group-ops-sub',
          type: 'group',
          title: '运维脚本与外链',
          shortTitle: '脚本',
          icon: 'box',
          order: 2,
          defaultExpanded: true,
          children: [
            {
              id: 'cmd-snapshot',
              type: 'item',
              title: '一键采集节点快照',
              shortTitle: '快照',
              subtitle: 'dispatch_command',
              icon: 'camera',
              order: 1,
              visible: true,
              action: {
                type: 'dispatch_command',
                command: 'capture_snapshot',
                confirmText: '确认对当前选中节点采集完整诊断快照？',
              },
            },
            {
              id: 'ext-runbook',
              type: 'item',
              title: '排障手册 (外链)',
              shortTitle: '手册',
              subtitle: 'external_link + 变量插值',
              icon: 'external-link',
              order: 2,
              visible: true,
              action: {
                type: 'external_link',
                url: 'https://example.com/runbook?cluster={{cluster}}&node={{node}}',
                target: '_blank',
              },
            },
          ],
        },
      ],
    },
    ...(
      [
        ['cluster-monitor', '集群监控大盘', '监控', 'layout-dashboard'],
        ['service-topology', '服务拓扑视图', '拓扑', 'git-branch'],
        ['alert-center', '告警规则中心', '告警', 'heart-pulse'],
        ['slow-sql', '慢 SQL 诊断台', '慢SQL', 'file-search'],
        ['jvm-profile', '内存与 GC 画像', '内存', 'cpu'],
        ['packet-probe', '网络丢包探测', '网络', 'connection'],
        ['storage-iops', '存储 IOPS 分析', '存储', 'box'],
        ['k8s-scheduler', '调度事件审计', '调度', 'sliders'],
        ['config-diff', '配置变更追踪', '变更', 'camera'],
        ['capacity-plan', '容量趋势评估', '容量', 'terminal'],
        ['traffic-replay', '压测流量回放', '压测', 'external-link'],
        ['audit-trail', '平台操作审计', '审计', 'folder'],
      ] as const
    ).map(([slug, title, shortTitle, icon], idx): MenuNode => ({
      id: `ext-tool-${String(idx + 1).padStart(2, '0')}`,
      type: 'item',
      title,
      shortTitle,
      subtitle: '外部集成工具 (外链)',
      icon,
      order: 20 + idx,
      visible: true,
      action: {
        type: 'external_link',
        url: `https://example.com/tools/${slug}?cluster={{cluster}}&node={{node}}`,
        target: '_blank',
      },
    })),
  ],
};

let offlineMenuPayload: MenuPayload = structuredClone(DEFAULT_MOCK_MENU_PAYLOAD);

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const body = (await res.json()) as ApiResult<T>;
  if (body.code !== 0) {
    throw new Error(body.message || `业务错误 (${body.code})`);
  }
  return body.data;
}

/** 优先调用真实 FastAPI PortalService (GET /api/portal/menus)，离线时自动降级为本地兜底 */
export async function fetchPortalMenus(): Promise<MenuPayload> {
  try {
    return await requestJson<MenuPayload>('/api/portal/menus');
  } catch (err) {
    console.warn('[Portal API] 后端 PortalService 不可用，降级为本地兜底菜单:', err);
    return structuredClone(offlineMenuPayload);
  }
}

/** 持久化保存菜单树到 PostgreSQL (PUT /api/portal/menus/tree) */
export async function savePortalMenus(nextMenus: MenuNode[]): Promise<MenuPayload> {
  try {
    return await requestJson<MenuPayload>('/api/portal/menus/tree', {
      method: 'PUT',
      body: JSON.stringify({ menus: nextMenus }),
    });
  } catch (err) {
    console.warn('[Portal API] 后端不可用，仅更新前端内存兜底菜单:', err);
    offlineMenuPayload = {
      version: `offline-${Date.now()}`,
      menus: structuredClone(nextMenus),
    };
    return structuredClone(offlineMenuPayload);
  }
}

/** 重置 PostgreSQL 菜单为默认种子配置 (POST /api/portal/menus/reset) */
export async function resetPortalMenus(): Promise<MenuPayload> {
  try {
    return await requestJson<MenuPayload>('/api/portal/menus/reset', {
      method: 'POST',
    });
  } catch (err) {
    console.warn('[Portal API] 后端不可用，重置前端内存兜底菜单:', err);
    offlineMenuPayload = structuredClone(DEFAULT_MOCK_MENU_PAYLOAD);
    return structuredClone(offlineMenuPayload);
  }
}

/** 从 PortalService 加载顶栏上下文下拉字典 */
export async function fetchContextOptions(): Promise<ContextOptionsPayload | null> {
  try {
    return await requestJson<ContextOptionsPayload>('/api/portal/context/options');
  } catch {
    return null;
  }
}

/** 过滤不可见节点、按 order 递归排序，并生成 O(1) 平铺索引 */
export function normalizeAndIndexMenus(nodes: MenuNode[] = []): {
  tree: MenuNode[];
  index: Map<string, MenuNode>;
} {
  const index = new Map<string, MenuNode>();

  function walk(list: MenuNode[]): MenuNode[] {
    return list
      .filter((n) => n && n.visible !== false)
      .slice()
      .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
      .map((node) => {
        const copy: MenuNode = { ...node };
        if (copy.type === 'group' && Array.isArray(copy.children)) {
          copy.children = walk(copy.children);
        }
        index.set(copy.id, copy);
        return copy;
      });
  }

  return {
    tree: walk(nodes),
    index,
  };
}

/** 从菜单树递归推导面包屑层级 */
export function getBreadcrumbsById(tree: MenuNode[] = [], targetId: string): BreadcrumbItem[] {
  if (!targetId) return [];

  function findPath(nodes: MenuNode[], trail: BreadcrumbItem[]): BreadcrumbItem[] | null {
    for (const node of nodes) {
      const nextTrail = [...trail, { id: node.id, title: node.title }];
      if (node.id === targetId) return nextTrail;
      if (node.children?.length) {
        const found = findPath(node.children, nextTrail);
        if (found) return found;
      }
    }
    return null;
  }

  return findPath(tree, []) || [];
}

/** 判断分组下是否有任意后代节点处于激活状态 */
export function hasActiveDescendant(groupNode: MenuNode, activeIds: string[]): boolean {
  if (!groupNode?.children?.length) return false;
  return groupNode.children.some((child) => {
    if (activeIds.includes(child.id)) return true;
    if (child.children?.length) return hasActiveDescendant(child, activeIds);
    return false;
  });
}

/** 安全替换 URL 中的上下文模板变量 {{cluster}} / {{node}} / {{timeRange}} */
export function interpolateUrl(template: string, context: Record<string, string> = {}): string {
  if (!template) return '';
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    const val = context[key];
    return val !== undefined && val !== null ? encodeURIComponent(String(val)) : '';
  });
}

/** 校验外链协议白名单 */
export function isSafeHttpUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
