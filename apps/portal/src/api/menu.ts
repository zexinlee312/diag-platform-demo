import type { BreadcrumbItem, MenuNode, MenuPayload } from '@/models/menu';

/**
 * 模拟后端配置中心返回的「数据驱动菜单」Schema
 */
export const DEFAULT_MOCK_MENU_PAYLOAD: MenuPayload = {
  version: '20261212.3',
  menus: [
    {
      id: 'overview',
      type: 'item',
      title: '应用中心概览',
      shortTitle: '概览',
      subtitle: 'M3 数据驱动架构',
      icon: 'layout-dashboard',
      order: 1,
      visible: true,
      action: {
        type: 'open_tab',
        keepAlive: true,
      },
      runtime: {
        mode: 'builtin',
        componentKey: 'overview',
      },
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
      action: {
        type: 'open_tab',
        keepAlive: true,
        defaultParams: { autoScan: '1' },
      },
      runtime: {
        mode: 'monorepo',
        componentKey: 'tool-health',
      },
    },
    {
      id: 'tool-log',
      type: 'item',
      title: '日志检索诊断',
      shortTitle: '日志',
      subtitle: 'Vue 3 · Wujie 微前端',
      icon: 'file-search',
      order: 3,
      visible: true,
      action: {
        type: 'open_tab',
        keepAlive: true,
      },
      runtime: {
        mode: 'wujie',
        entry: '/micro/tool-log/',
        preload: true,
        syncRoute: false,
      },
    },
    {
      id: 'tool-metrics',
      type: 'item',
      title: '链路与指标诊断',
      shortTitle: '链路',
      subtitle: 'React 18 · Wujie 微前端',
      icon: 'git-branch',
      order: 4,
      visible: true,
      action: {
        type: 'open_tab',
        keepAlive: true,
      },
      runtime: {
        mode: 'wujie',
        entry: '/micro/tool-metrics/',
        preload: false,
        syncRoute: false,
      },
    },
    {
      id: 'group-ops',
      type: 'group',
      title: '运维与外部集成',
      shortTitle: '集成',
      icon: 'folder',
      order: 10,
      defaultExpanded: true,
      children: [
        {
          id: 'tool-terminal',
          type: 'item',
          title: 'Web 诊断终端',
          shortTitle: '终端',
          subtitle: '右侧抽屉 · iframe',
          icon: 'terminal',
          badge: { text: '抽屉', tone: 'warn' },
          order: 1,
          visible: true,
          action: {
            type: 'open_drawer',
            drawerWidth: '640px',
          },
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
  ],
};

let activeMenuPayload: MenuPayload = structuredClone(DEFAULT_MOCK_MENU_PAYLOAD);

/** 模拟 GET /api/portal/menus */
export async function fetchPortalMenus(): Promise<MenuPayload> {
  await new Promise((resolve) => setTimeout(resolve, 60));
  return structuredClone(activeMenuPayload);
}

/** 模拟后台配置更新 */
export function updateMockMenus(nextMenus: MenuNode[]): MenuPayload {
  activeMenuPayload = {
    version: `mock-${Date.now()}`,
    menus: structuredClone(nextMenus),
  };
  return structuredClone(activeMenuPayload);
}

export function resetMockMenus(): MenuPayload {
  activeMenuPayload = structuredClone(DEFAULT_MOCK_MENU_PAYLOAD);
  return structuredClone(activeMenuPayload);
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
