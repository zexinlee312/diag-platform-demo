import { computed, reactive, ref, watch } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { initPortalHub, type GlobalContext, type PortalHub } from '@diag/sdk';
import {
  fetchPortalMenus,
  interpolateUrl,
  isSafeHttpUrl,
  normalizeAndIndexMenus,
  resetPortalMenus,
  savePortalMenus,
} from '@/api/menu';
import { createWorkspaceHandoff, fetchWorkspaceHandoff } from '@/api/workspace';
import type { MenuNode } from '@/models/menu';
import type { GlobalModalPayload } from '@/models/portal';
import { globalContext } from '@/stores/useAppStore';

export const MAX_ALIVE_TABS = 5;

export const DATA_MANAGEMENT_MENU_NODE: MenuNode = {
  id: 'data-management',
  type: 'item',
  title: '数据管理',
  shortTitle: '数据',
  subtitle: '待开发模块',
  icon: 'database',
  order: 900,
  visible: true,
  action: { type: 'open_tab', keepAlive: true },
  runtime: { mode: 'builtin', componentKey: 'data-management' },
};

const menuVersion = ref('loading');
const menuTree = ref<MenuNode[]>([]);
const menuIndex = ref<Map<string, MenuNode>>(new Map());
const expandedMap = reactive<Record<string, boolean>>({});

const openTabs = ref<MenuNode[]>([]);
const activeToolId = ref('overview');
const navParamsMap = reactive<Record<string, Record<string, string>>>({});

const drawerVisible = ref(false);
const drawerTool = ref<MenuNode | null>(null);

const globalModal = ref<GlobalModalPayload | null>(null);
const showMenuConfigModal = ref(false);

let hub: PortalHub | null = null;
let watchInitialized = false;

function syncUrlDeepLink(toolId: string, handoffId?: string): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  if (toolId && toolId !== 'overview') {
    url.searchParams.set('activeTool', toolId);
  } else {
    url.searchParams.delete('activeTool');
  }
  if (handoffId) {
    url.searchParams.set('handoffId', handoffId);
  } else if (!navParamsMap[toolId]?.handoffId) {
    url.searchParams.delete('handoffId');
  }
  window.history.replaceState({}, '', url.toString());
}

function ensureHub(): PortalHub {
  if (!hub) {
    hub = initPortalHub({
      getContext: () => ({ ...globalContext }),
      onNavigate: (toolId, params) => navigateById(toolId, params),
      onNotify: ({ toolId, level, message }) => showNotify(toolId, level, message),
      onOpenModal: (payload) => {
        globalModal.value = payload;
      },
      onCreateHandoff: (params) => createWorkspaceHandoff(params),
      onGetHandoff: ({ handoffId }) => fetchWorkspaceHandoff(handoffId),
      onWakeUpTool: (toolId) => {
        const node = menuIndex.value.get(toolId);
        if (node) {
          void dispatchMenuAction(node);
        }
      },
      onPatchContext: (partial) => {
        for (const [k, v] of Object.entries(partial)) {
          if (typeof v === 'string') {
            (globalContext as GlobalContext)[k] = v;
          }
        }
        return { ...globalContext };
      },
      onConfirm: async ({ title, message, confirmText, cancelText, type }) => {
        try {
          await ElMessageBox.confirm(message, title, {
            confirmButtonText: confirmText || '确认',
            cancelButtonText: cancelText || '取消',
            type: type || 'info',
          });
          return true;
        } catch {
          return false;
        }
      },
    });
  }

  if (!watchInitialized) {
    watchInitialized = true;
    watch(
      () => ({ ...globalContext }),
      (nextCtx) => {
        hub?.syncContext(nextCtx as GlobalContext);
      },
      { deep: true }
    );
    watch(activeToolId, (nextId, prevId) => {
      if (prevId && prevId !== nextId) {
        hub?.emitLifecycle(prevId, 'deactivated');
      }
      if (nextId) {
        hub?.emitLifecycle(nextId, 'activated');
        syncUrlDeepLink(nextId, navParamsMap[nextId]?.handoffId);
      }
    });
  }

  return hub;
}

export function setIframeRef(refKey: string, toolId: string, el: unknown): void {
  ensureHub().registerIframe(refKey, toolId, el instanceof HTMLIFrameElement ? el : null);
}

export function showNotify(toolId: string, level: string, message: string): void {
  const type = (['success', 'warning', 'info', 'error'] as const).includes(
    level as 'success' | 'warning' | 'info' | 'error'
  )
    ? (level as 'success' | 'warning' | 'info' | 'error')
    : 'info';

  ElMessage({
    type,
    message: `[${toolId}] ${message}`,
    duration: 3200,
    offset: 72,
  });
}

export function resolveEntryUrl(entry = ''): string {
  const interpolated = interpolateUrl(entry, globalContext);
  if (interpolated.startsWith('http://') || interpolated.startsWith('https://')) {
    return interpolated;
  }
  return `${window.location.origin}${interpolated}`;
}

export function resolveIframeUrl(entry = '', toolId: string): string {
  const base = resolveEntryUrl(entry);
  const params = navParamsMap[toolId];
  if (!params || Object.keys(params).length === 0) return base;
  const qs = new URLSearchParams(params).toString();
  return `${base}${base.includes('?') ? '&' : '?'}${qs}`;
}

export function syncContextToIframe(refKey: string): void {
  hub?.syncContextToIframe(refKey);
}

export function toggleGroupExpand(groupId: string): void {
  const node = menuIndex.value.get(groupId);
  const current = groupId in expandedMap ? expandedMap[groupId] : node?.defaultExpanded !== false;
  expandedMap[groupId] = !current;
}

export function openInTab(menuNode: MenuNode, params: Record<string, string> | null = null): void {
  const toolId = menuNode.id;
  if (params) {
    navParamsMap[toolId] = { ...params };
  }

  const existing = openTabs.value.find((t) => t.id === toolId);
  if (!existing) {
    if (openTabs.value.length >= MAX_ALIVE_TABS) {
      const evictCandidate = openTabs.value.find(
        (t) => t.id !== 'overview' && t.id !== activeToolId.value
      );
      if (evictCandidate) {
        closeTab(evictCandidate.id);
      }
    }
    openTabs.value.push(menuNode);
  }
  activeToolId.value = toolId;

  if (params) {
    ensureHub().pushNavParams(toolId, params);
    syncUrlDeepLink(toolId, params.handoffId);
  }
}

export function closeTab(toolId: string): void {
  const idx = openTabs.value.findIndex((t) => t.id === toolId);
  if (idx === -1) return;
  hub?.emitLifecycle(toolId, 'beforeDestroy');
  const [removed] = openTabs.value.splice(idx, 1);
  hub?.registerIframe(removed.id, removed.id, null);
  if (activeToolId.value === toolId) {
    const fallback = openTabs.value[Math.max(0, idx - 1)];
    activeToolId.value = fallback ? fallback.id : 'overview';
  }
}

export function onDrawerClosed(): void {
  if (drawerTool.value) {
    hub?.emitLifecycle(drawerTool.value.id, 'beforeDestroy');
    hub?.registerIframe('__drawer__', drawerTool.value.id, null);
  }
  drawerTool.value = null;
}

function executeCommand(menuNode: MenuNode): void {
  const cmd = menuNode.action?.command;
  if (cmd === 'capture_snapshot') {
    globalModal.value = {
      toolId: menuNode.id,
      title: `节点诊断快照采集完成 (${globalContext.node})`,
      content:
        `指令: ${cmd}\n` +
        `集群: ${globalContext.cluster}\n` +
        `节点: ${globalContext.node}\n` +
        `时间窗: ${globalContext.timeRange}\n` +
        `采集产物: snapshot-${globalContext.node}-${Date.now()}.tar.gz (模拟)`,
    };
  } else {
    ElMessage.success({
      message: `已执行指令「${menuNode.title}」(${cmd || ''})`,
      offset: 72,
    });
  }
}

export async function dispatchMenuAction(
  menuNode: MenuNode,
  overrideParams: Record<string, string> | null = null
): Promise<void> {
  if (!menuNode || menuNode.type !== 'item') return;
  const action = menuNode.action || { type: 'open_tab' as const };
  const mergedParams = { ...(action.defaultParams || {}), ...(overrideParams || {}) };

  if (action.type === 'open_tab') {
    openInTab(menuNode, Object.keys(mergedParams).length > 0 ? mergedParams : null);
  } else if (action.type === 'open_drawer') {
    if (Object.keys(mergedParams).length > 0) {
      navParamsMap[menuNode.id] = mergedParams;
    }
    drawerTool.value = menuNode;
    drawerVisible.value = true;
    ensureHub().emitLifecycle(menuNode.id, 'activated');
  } else if (action.type === 'external_link') {
    const finalUrl = interpolateUrl(action.url || '', globalContext);
    if (!isSafeHttpUrl(finalUrl)) {
      ElMessage.error({ message: `已拦截不安全的外链协议: ${finalUrl}`, offset: 72 });
      return;
    }
    window.open(finalUrl, action.target || '_blank', 'noopener,noreferrer');
    ElMessage.info({ message: `已打开外部链接: ${finalUrl}`, offset: 72 });
  } else if (action.type === 'dispatch_command') {
    if (action.confirmText) {
      try {
        await ElMessageBox.confirm(action.confirmText, `执行确认: ${menuNode.title}`, {
          confirmButtonText: '确认执行',
          cancelButtonText: '取消',
          type: 'info',
        });
        executeCommand(menuNode);
      } catch {
        // 用户取消
      }
    } else {
      executeCommand(menuNode);
    }
  }
}

export function openDataManagement(): void {
  openInTab(DATA_MANAGEMENT_MENU_NODE);
}

export function navigateById(
  toolId: string,
  params: Record<string, string> | null = null
): void {
  if (toolId === DATA_MANAGEMENT_MENU_NODE.id) {
    openInTab(DATA_MANAGEMENT_MENU_NODE, params);
    return;
  }
  const node = menuIndex.value.get(toolId);
  if (node) {
    void dispatchMenuAction(node, params);
  } else {
    ElMessage.warning({ message: `未在当前菜单配置中找到目标工具: ${toolId}`, offset: 72 });
  }
}

function applyLoadedPayload(payload: { version: string; menus: MenuNode[] }): void {
  menuVersion.value = payload.version;
  const { tree, index } = normalizeAndIndexMenus(payload.menus);
  menuTree.value = tree;
  menuIndex.value = index;

  if (openTabs.value.length === 0) {
    const first = index.get('overview') || flatMenuItems.value[0];
    if (first) {
      openTabs.value = [first];
      activeToolId.value = first.id;
    }

    if (typeof window !== 'undefined') {
      const search = new URLSearchParams(window.location.search);
      const deepTool = search.get('activeTool');
      const deepHandoff = search.get('handoffId');
      if (deepTool === DATA_MANAGEMENT_MENU_NODE.id) {
        openDataManagement();
      } else if (deepTool && index.has(deepTool)) {
        const targetNode = index.get(deepTool)!;
        void dispatchMenuAction(targetNode, deepHandoff ? { handoffId: deepHandoff } : null);
      }
    }
  } else {
    openTabs.value = openTabs.value.map((tab) => index.get(tab.id) || tab);
  }
}

export async function reloadMenus(): Promise<void> {
  const payload = await fetchPortalMenus();
  applyLoadedPayload(payload);
}

export async function handleResetMenus(): Promise<void> {
  const payload = await resetPortalMenus();
  applyLoadedPayload(payload);
  ElMessage.success({ message: '已恢复默认菜单配置（已同步 PostgreSQL）', offset: 72 });
}

export async function applyCustomMenus(nextMenus: MenuNode[]): Promise<void> {
  const payload = await savePortalMenus(nextMenus);
  showMenuConfigModal.value = false;
  applyLoadedPayload(payload);
  ElMessage.success({
    message: `菜单配置已保存并热更新 (${payload.version})`,
    offset: 72,
  });
}

export function initPortalRuntime(): () => void {
  ensureHub();
  void reloadMenus();

  return () => {
    hub?.dispose();
    hub = null;
    watchInitialized = false;
  };
}

const activeTab = computed(() => openTabs.value.find((t) => t.id === activeToolId.value));

const activeMenuIds = computed(() => {
  const ids = [activeToolId.value];
  if (drawerVisible.value && drawerTool.value?.id) {
    ids.push(drawerTool.value.id);
  }
  return ids.filter(Boolean);
});

const aliveMonorepoNames = computed(() =>
  openTabs.value
    .filter((t) => t.runtime?.mode === 'monorepo' && t.action?.keepAlive !== false)
    .map((t) => t.id)
);

const flatMenuItems = computed(() => {
  const list: MenuNode[] = [];
  for (const node of menuIndex.value.values()) {
    if (node.type === 'item') list.push(node);
  }
  return list;
});

export function usePortalStore() {
  return {
    menuVersion,
    menuTree,
    menuIndex,
    expandedMap,
    openTabs,
    activeToolId,
    activeTab,
    activeMenuIds,
    aliveMonorepoNames,
    flatMenuItems,
    navParamsMap,
    drawerVisible,
    drawerTool,
    globalModal,
    showMenuConfigModal,
  };
}
