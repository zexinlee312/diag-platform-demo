import { computed, reactive, ref, watch } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import WujieVue from 'wujie-vue3';
import { MSG_TYPE, initMonorepoBridge } from '@diag/sdk';
import {
  fetchPortalMenus,
  interpolateUrl,
  isSafeHttpUrl,
  normalizeAndIndexMenus,
  resetPortalMenus,
  savePortalMenus,
} from '@/api/menu';
import type { MenuNode } from '@/models/menu';
import type { GlobalModalPayload } from '@/models/portal';
import { globalContext } from '@/stores/useAppStore';

const { bus, destroyApp } = WujieVue;

export const MAX_ALIVE_TABS = 5;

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

const iframeRefs = new Map<string, HTMLIFrameElement>();

let bridgeInitialized = false;
let monorepoBridge: ReturnType<typeof initMonorepoBridge> | null = null;
let watchInitialized = false;
let listenersBound = false;

function ensureBridge() {
  if (!bridgeInitialized) {
    bridgeInitialized = true;
    monorepoBridge = initMonorepoBridge({
      getContext: () => ({ ...globalContext }),
      onNavigate: (toolId, params) => navigateById(toolId, params),
      onNotify: ({ toolId, level, message }) => showNotify(toolId, level, message),
      onOpenModal: (payload) => {
        globalModal.value = payload;
      },
    });
  }
  if (!watchInitialized) {
    watchInitialized = true;
    watch(
      () => ({ ...globalContext }),
      () => {
        broadcastContext();
      },
      { deep: true }
    );
  }
}

export function setIframeRef(id: string, el: unknown): void {
  if (el instanceof HTMLIFrameElement) {
    iframeRefs.set(id, el);
  } else {
    iframeRefs.delete(id);
  }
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
  const frame = iframeRefs.get(refKey);
  if (!frame?.contentWindow) return;
  frame.contentWindow.postMessage(
    { type: MSG_TYPE.CONTEXT_SYNC, payload: { ...globalContext } },
    '*'
  );
}

function broadcastContext(): void {
  const snapshot = { ...globalContext };
  monorepoBridge?.syncContext(snapshot);
  bus.$emit(MSG_TYPE.CONTEXT_SYNC, snapshot);
  for (const [key] of iframeRefs.entries()) {
    syncContextToIframe(key);
  }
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
    const mode = menuNode.runtime?.mode;
    if (mode === 'monorepo') {
      monorepoBridge?.pushNavParams(toolId, params);
    } else if (mode === 'wujie') {
      bus.$emit(`${MSG_TYPE.NAVIGATE_TOOL}:${toolId}`, params);
    } else if (mode === 'iframe') {
      const frame = iframeRefs.get(toolId);
      frame?.contentWindow?.postMessage(
        { type: MSG_TYPE.NAVIGATE_TOOL, payload: { toolId, params } },
        '*'
      );
    }
  }
}

export function closeTab(toolId: string): void {
  const idx = openTabs.value.findIndex((t) => t.id === toolId);
  if (idx === -1) return;
  const [removed] = openTabs.value.splice(idx, 1);
  if (removed.runtime?.mode === 'wujie') {
    destroyApp(removed.id);
  }
  iframeRefs.delete(removed.id);
  if (activeToolId.value === toolId) {
    const fallback = openTabs.value[Math.max(0, idx - 1)];
    activeToolId.value = fallback ? fallback.id : 'overview';
  }
}

export function onDrawerClosed(): void {
  iframeRefs.delete('__drawer__');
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

export function navigateById(
  toolId: string,
  params: Record<string, string> | null = null
): void {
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

function handleIframeMessage(event: MessageEvent): void {
  const data = event.data as Record<string, any> | null;
  if (!data || typeof data !== 'object') return;
  if (data.type === MSG_TYPE.REQUEST_CONTEXT && data.toolId) {
    syncContextToIframe(String(data.toolId));
    syncContextToIframe('__drawer__');
  } else if (data.type === MSG_TYPE.NAVIGATE_TOOL && data.payload?.toolId) {
    navigateById(String(data.payload.toolId), data.payload.params || {});
  } else if (data.type === MSG_TYPE.GLOBAL_NOTIFY && data.payload) {
    showNotify(String(data.payload.toolId), String(data.payload.level), String(data.payload.message));
  } else if (data.type === MSG_TYPE.OPEN_GLOBAL_MODAL && data.payload) {
    globalModal.value = data.payload as GlobalModalPayload;
  }
}

function onBusNavigate({ toolId, params }: { toolId: string; params?: Record<string, string> }) {
  navigateById(toolId, params || null);
}

function onBusNotify({ toolId, level, message }: { toolId: string; level: string; message: string }) {
  showNotify(toolId, level, message);
}

function onBusModal(payload: GlobalModalPayload) {
  globalModal.value = payload;
}

export function initPortalRuntime(): () => void {
  ensureBridge();

  if (!listenersBound) {
    listenersBound = true;
    bus.$on(MSG_TYPE.NAVIGATE_TOOL, onBusNavigate);
    bus.$on(MSG_TYPE.GLOBAL_NOTIFY, onBusNotify);
    bus.$on(MSG_TYPE.OPEN_GLOBAL_MODAL, onBusModal);
    window.addEventListener('message', handleIframeMessage);
  }

  void reloadMenus();

  return () => {
    if (listenersBound) {
      listenersBound = false;
      bus.$off(MSG_TYPE.NAVIGATE_TOOL, onBusNavigate);
      bus.$off(MSG_TYPE.GLOBAL_NOTIFY, onBusNotify);
      bus.$off(MSG_TYPE.OPEN_GLOBAL_MODAL, onBusModal);
      window.removeEventListener('message', handleIframeMessage);
    }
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
