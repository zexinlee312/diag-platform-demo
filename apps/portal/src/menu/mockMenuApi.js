/**
 * 模拟后端配置中心返回的「数据驱动菜单」Schema
 * 支持：
 * - 多级可折叠嵌套树 (type: 'group' | 'item')
 * - 图标名 / 远程 SVG URL
 * - 4 种交互行为 (open_tab | open_drawer | external_link | dispatch_command)
 * - 4 种应用运行时 (builtin | monorepo | wujie | iframe)
 */
export const DEFAULT_MOCK_MENU_PAYLOAD = {
  version: '20261212.1',
  menus: [
    {
      id: 'group-core',
      type: 'group',
      title: '核心诊断工具',
      icon: 'sliders',
      order: 10,
      defaultExpanded: true,
      children: [
        {
          id: 'overview',
          type: 'item',
          title: '应用中心概览',
          subtitle: '数据驱动菜单架构',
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
          subtitle: 'Vue 3 子包 (无独立端口)',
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
          subtitle: 'Vue 3 · port 5174',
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
          subtitle: 'React 18 · port 5175',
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
      ],
    },
    {
      id: 'group-ops',
      type: 'group',
      title: '辅助排查与外部集成',
      icon: 'folder',
      order: 20,
      defaultExpanded: true,
      children: [
        {
          id: 'tool-terminal',
          type: 'item',
          title: 'Web 诊断终端',
          subtitle: '默认右侧抽屉打开',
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
          title: '运维脚本与外链（二级折叠）',
          icon: 'box',
          order: 2,
          defaultExpanded: true,
          children: [
            {
              id: 'cmd-snapshot',
              type: 'item',
              title: '一键采集节点快照',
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

let activeMenuPayload = structuredClone(DEFAULT_MOCK_MENU_PAYLOAD);

/** 模拟 GET /api/portal/menus */
export async function fetchPortalMenus() {
  await new Promise((r) => setTimeout(r, 80));
  return structuredClone(activeMenuPayload);
}

/** 模拟后台配置更新，返回新版本号 */
export function updateMockMenus(nextMenus) {
  activeMenuPayload = {
    version: `mock-${Date.now()}`,
    menus: structuredClone(nextMenus),
  };
  return structuredClone(activeMenuPayload);
}

export function resetMockMenus() {
  activeMenuPayload = structuredClone(DEFAULT_MOCK_MENU_PAYLOAD);
  return structuredClone(activeMenuPayload);
}

/** 过滤不可见节点、按 order 递归排序，并生成 O(1) 平铺索引 */
export function normalizeAndIndexMenus(nodes = []) {
  const index = new Map();

  function walk(list) {
    return list
      .filter((n) => n && n.visible !== false)
      .slice()
      .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
      .map((node) => {
        const copy = { ...node };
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

/** 安全替换 URL 中的上下文模板变量 {{cluster}} / {{node}} / {{timeRange}} */
export function interpolateUrl(template, context = {}) {
  if (!template) return '';
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    const val = context[key];
    return val !== undefined && val !== null ? encodeURIComponent(String(val)) : '';
  });
}

/** 校验外链协议白名单，防止 javascript: 等 XSS */
export function isSafeHttpUrl(url) {
  if (!url) return false;
  if (url.startsWith('/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
