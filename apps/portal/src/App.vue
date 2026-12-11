<template>
  <div class="portal-shell" :class="{ dark: globalContext.theme === 'dark' }">
    <!-- 左侧统一导航菜单 -->
    <aside class="sidebar">
      <div class="brand">
        <div class="brand-logo">I</div>
        <div>
          <div class="brand-title">DiagHub · iframe 版</div>
          <div class="brand-sub">零侵入强隔离应用中心</div>
        </div>
      </div>

      <div class="menu-scroll">
        <div v-for="group in groupedTools" :key="group.category" class="menu-group">
          <div class="menu-category">{{ group.category }}</div>
          <button
            v-for="tool in group.items"
            :key="tool.id"
            class="menu-item"
            :class="{ active: activeToolId === tool.id }"
            @click="openTool(tool.id)"
          >
            <div class="menu-item-row">
              <span class="menu-name">{{ tool.name }}</span>
              <span class="mode-badge" :class="tool.loadMode">{{ modeLabel(tool.loadMode) }}</span>
            </div>
            <div class="menu-stack">{{ tool.stack }}</div>
          </button>
        </div>
      </div>

      <div class="sidebar-footer">
        <button class="btn-register" @click="showRegisterModal = true">+ 动态注册 iframe 工具</button>
      </div>
    </aside>

    <!-- 右侧主区域 -->
    <div class="main-area">
      <!-- 顶部全局诊断上下文栏 -->
      <header class="topbar">
        <div class="context-controls">
          <label class="ctrl-item">
            <span>集群</span>
            <select v-model="globalContext.cluster">
              <option value="prod-cn-east-01">prod-cn-east-01</option>
              <option value="prod-us-west-02">prod-us-west-02</option>
              <option value="staging-canary">staging-canary</option>
            </select>
          </label>
          <label class="ctrl-item">
            <span>目标节点</span>
            <select v-model="globalContext.node">
              <option value="node-k8s-worker-04">node-k8s-worker-04</option>
              <option value="node-k8s-worker-09">node-k8s-worker-09</option>
              <option value="node-redis-master-01">node-redis-master-01</option>
            </select>
          </label>
          <label class="ctrl-item">
            <span>时间窗</span>
            <select v-model="globalContext.timeRange">
              <option value="15m">最近 15 分钟</option>
              <option value="1h">最近 1 小时</option>
              <option value="6h">最近 6 小时</option>
            </select>
          </label>
        </div>

        <div class="topbar-right">
          <span class="url-pill" title="已开启主子路由 URL 同步，刷新浏览器可恢复当前工具">
            URL 同步: ?tool={{ activeToolId }}
          </span>
          <span class="alive-hint">保活上限: {{ openTabs.length }}/{{ MAX_ALIVE_TABS }}</span>
          <button class="theme-toggle" @click="toggleTheme">
            {{ globalContext.theme === 'dark' ? '☀️ 浅色模式' : '🌙 深色模式' }}
          </button>
        </div>
      </header>

      <!-- 多 Tab 页签栏（iframe 保活 + 局部刷新 + 关闭销毁） -->
      <div class="tabbar">
        <div
          v-for="tab in openTabs"
          :key="tab.id"
          class="tab-item"
          :class="{ active: activeToolId === tab.id }"
          @click="switchTab(tab.id)"
        >
          <span v-if="tab.loadMode === 'iframe'" class="dot" :class="{ ready: iframeReadyMap[tab.id] }"></span>
          <span>{{ tab.name }}</span>
          <button
            v-if="tab.loadMode === 'iframe'"
            class="tab-action"
            title="刷新当前 iframe"
            @click.stop="reloadIframe(tab.id)"
          >
            ↻
          </button>
          <button
            v-if="openTabs.length > 1"
            class="tab-action"
            title="关闭并释放 iframe 内存"
            @click.stop="closeTab(tab.id)"
          >
            ×
          </button>
        </div>
      </div>

      <!-- 工具渲染区 -->
      <main class="workspace">
        <template v-for="tab in openTabs" :key="tab.id">
          <!-- 1. 内置应用中心概览 -->
          <section v-if="tab.loadMode === 'builtin'" v-show="activeToolId === tab.id" class="builtin-view">
            <div class="hero-card">
              <h1>统一诊断应用中心 · 纯 iframe 架构方案 Demo</h1>
              <p>
                本分支采用 <b>原生 iframe 强隔离 + 同域网关代理 + postMessage 统一 SDK + 主子 URL 同步</b> 方案。所有子服务完全零侵入，不依赖任何微前端框架。
              </p>
            </div>

            <div class="arch-grid">
              <div class="arch-card" v-for="tool in tools.filter(t => t.loadMode !== 'builtin')" :key="tool.id">
                <div class="arch-card-head">
                  <h3>{{ tool.name }}</h3>
                  <span class="mode-badge" :class="tool.loadMode">{{ modeLabel(tool.loadMode) }}</span>
                </div>
                <p class="arch-desc">{{ tool.description }}</p>
                <div class="arch-meta">技术栈 / 端口: <code>{{ tool.stack }}</code></div>
                <div class="arch-meta">同域入口: <code>{{ tool.entry }}</code></div>
                <button class="btn-open" @click="openTool(tool.id)">打开工具 →</button>
              </div>
            </div>

            <div class="guide-card">
              <h3>本 Demo 如何解决 iframe 架构的 4 大经典痛点</h3>
              <ol>
                <li><b>痛点 1（刷新浏览器丢失当前页）</b>：切换工具或联动跳转时实时同步地址栏（如 <code>?tool=tool-metrics&amp;traceId=tr-98f2a1</code>），刷新页面可自动恢复。</li>
                <li><b>痛点 2（弹窗被锁在 iframe 内部）</b>：在「日志检索诊断」点击 <code>顶层导出报告弹窗</code> 或在「Web 诊断终端」点击 <code>请求主应用弹出全局诊断弹窗</code>，均由基座在全屏顶层弹出。</li>
                <li><b>痛点 3（切换白屏 vs 内存爆炸）</b>：使用 <code>v-show</code> 保活多 Tab（搜索词/笔记不丢失），同时设置 <code>MAX_ALIVE_TABS</code> LRU 上限并支持点击 Tab 上 <code>×</code> 彻底销毁释放内存。</li>
                <li><b>痛点 4（跨域 Cookie 与初始消息竞态）</b>：通过同域网关挂载在 <code>/tools/*</code> 下，且子工具加载后主动发送 <code>IFRAME_READY</code> 握手包拉取最新上下文。</li>
              </ol>
            </div>
          </section>

          <!-- 2. 纯 iframe 接入容器 -->
          <div
            v-else-if="tab.loadMode === 'iframe'"
            v-show="activeToolId === tab.id"
            class="iframe-container"
          >
            <div v-if="!iframeReadyMap[tab.id]" class="iframe-loading">
              正在加载独立服务「{{ tab.name }}」({{ tab.entry }}) ...
            </div>
            <iframe
              :key="`${tab.id}-${reloadNonce[tab.id] || 0}`"
              :ref="(el) => setIframeRef(tab.id, el)"
              :src="resolveIframeUrl(tab.entry, tab.id)"
              class="tool-iframe"
              title="iframe diagnostic tool"
              @load="onIframeLoad(tab.id)"
            />
          </div>
        </template>
      </main>
    </div>

    <!-- 全局 Toast 通知 -->
    <div v-if="toast" class="global-toast" :class="toast.level">
      <span>[{{ toast.toolId }}] {{ toast.message }}</span>
    </div>

    <!-- 全局模态弹窗（解决 iframe 弹窗遮挡受限的核心方案） -->
    <div v-if="globalModal" class="modal-backdrop" @click.self="globalModal = null">
      <div class="modal-box">
        <div class="modal-header">
          <h3>{{ globalModal.title }}</h3>
          <button class="modal-x" @click="globalModal = null">×</button>
        </div>
        <div class="modal-body">
          <pre>{{ globalModal.content }}</pre>
        </div>
        <div class="modal-footer">
          <span class="modal-source">来源工具 (iframe): {{ globalModal.toolId }}</span>
          <button class="btn-open" @click="globalModal = null">关闭</button>
        </div>
      </div>
    </div>

    <!-- 动态注册新 iframe 工具弹窗 -->
    <div v-if="showRegisterModal" class="modal-backdrop" @click.self="showRegisterModal = false">
      <div class="modal-box">
        <div class="modal-header">
          <h3>动态上架新 iframe 诊断工具</h3>
          <button class="modal-x" @click="showRegisterModal = false">×</button>
        </div>
        <form class="register-form" @submit.prevent="registerNewTool">
          <label>
            工具名称
            <input v-model="newTool.name" required placeholder="例如：Grafana 监控面板" />
          </label>
          <label>
            入口地址 (同域路径或外部 URL)
            <input v-model="newTool.entry" required placeholder="/tools/tool-terminal/" />
          </label>
          <label>
            工具说明
            <input v-model="newTool.description" placeholder="一句话说明该诊断工具用途" />
          </label>
          <div class="modal-footer">
            <button type="button" class="btn-cancel" @click="showRegisterModal = false">取消</button>
            <button type="submit" class="btn-open">确认上架并打开</button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue';
import { MSG_TYPE } from '@diag/sdk';
import { INITIAL_TOOL_REGISTRY } from './registry';

const MAX_ALIVE_TABS = 4;

const tools = ref([...INITIAL_TOOL_REGISTRY]);
const openTabs = ref([INITIAL_TOOL_REGISTRY[0]]);
const activeToolId = ref('overview');
const navParamsMap = reactive({});
const iframeReadyMap = reactive({});
const reloadNonce = reactive({});

const globalContext = reactive({
  cluster: 'prod-cn-east-01',
  node: 'node-k8s-worker-04',
  timeRange: '15m',
  theme: 'light',
  operator: 'platform-admin',
});

const toast = ref(null);
const globalModal = ref(null);
const showRegisterModal = ref(false);
const newTool = reactive({
  name: '',
  entry: '/tools/tool-terminal/',
  description: '通过配置中心动态注册的独立 iframe 诊断工具',
});

const iframeRefs = new Map();
let toastTimer = null;

function setIframeRef(id, el) {
  if (el) {
    iframeRefs.set(id, el);
  } else {
    iframeRefs.delete(id);
  }
}

const groupedTools = computed(() => {
  const map = new Map();
  for (const t of tools.value) {
    if (!map.has(t.category)) map.set(t.category, []);
    map.get(t.category).push(t);
  }
  return Array.from(map.entries()).map(([category, items]) => ({ category, items }));
});

function modeLabel(mode) {
  return mode === 'iframe' ? 'iframe' : '基座';
}

function resolveEntryUrl(entry) {
  if (entry.startsWith('http://') || entry.startsWith('https://')) return entry;
  return `${window.location.origin}${entry}`;
}

function resolveIframeUrl(entry, toolId) {
  const base = resolveEntryUrl(entry);
  const params = navParamsMap[toolId];
  if (!params || Object.keys(params).length === 0) return base;
  const qs = new URLSearchParams(params).toString();
  return `${base}${base.includes('?') ? '&' : '?'}${qs}`;
}

/** 将当前激活工具与参数同步到浏览器地址栏，解决 iframe 刷新丢失状态痛点 */
function syncBrowserUrl(toolId, params = null) {
  const url = new URL(window.location.href);
  url.search = '';
  if (toolId && toolId !== 'overview') {
    url.searchParams.set('tool', toolId);
    const activeParams = params || navParamsMap[toolId];
    if (activeParams) {
      for (const [k, v] of Object.entries(activeParams)) {
        if (k !== 'tool' && v !== undefined && v !== null && v !== '') {
          url.searchParams.set(k, String(v));
        }
      }
    }
  }
  window.history.replaceState(null, '', url.toString());
}

function showToast(toolId, level, message) {
  toast.value = { toolId, level, message };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.value = null;
  }, 3500);
}

function openTool(toolId, params = null, shouldSyncUrl = true) {
  const target = tools.value.find((t) => t.id === toolId);
  if (!target) return;

  if (params && Object.keys(params).length > 0) {
    navParamsMap[toolId] = { ...params };
  }

  const existing = openTabs.value.find((t) => t.id === toolId);
  if (!existing) {
    // 超过保活上限时按 LRU 回收最久未访问的非概览 Tab，释放 iframe 内存
    if (openTabs.value.length >= MAX_ALIVE_TABS) {
      const evictCandidate = openTabs.value.find((t) => t.id !== 'overview' && t.id !== activeToolId.value);
      if (evictCandidate) {
        closeTab(evictCandidate.id);
      }
    }
    if (target.loadMode === 'iframe') {
      iframeReadyMap[toolId] = false;
    }
    openTabs.value.push(target);
  } else if (params && target.loadMode === 'iframe') {
    // 已保活的 iframe 通过 postMessage 实时推送新参数，无需整页刷新
    const frame = iframeRefs.get(toolId);
    frame?.contentWindow?.postMessage(
      { type: MSG_TYPE.NAVIGATE_TOOL, payload: { toolId, params } },
      window.location.origin
    );
  }

  activeToolId.value = toolId;
  if (shouldSyncUrl) {
    syncBrowserUrl(toolId, params);
  }
}

function switchTab(toolId) {
  activeToolId.value = toolId;
  syncBrowserUrl(toolId);
}

function reloadIframe(toolId) {
  iframeReadyMap[toolId] = false;
  reloadNonce[toolId] = (reloadNonce[toolId] || 0) + 1;
}

function closeTab(toolId) {
  const idx = openTabs.value.findIndex((t) => t.id === toolId);
  if (idx === -1) return;
  openTabs.value.splice(idx, 1);
  delete iframeReadyMap[toolId];
  iframeRefs.delete(toolId);

  if (activeToolId.value === toolId) {
    const fallback = openTabs.value[Math.max(0, idx - 1)];
    const nextId = fallback ? fallback.id : 'overview';
    activeToolId.value = nextId;
    syncBrowserUrl(nextId);
  }
}

function toggleTheme() {
  globalContext.theme = globalContext.theme === 'dark' ? 'light' : 'dark';
}

function getIframeTargetOrigin(toolId) {
  const tool = tools.value.find((t) => t.id === toolId);
  if (!tool?.entry) return window.location.origin;
  try {
    return new URL(resolveEntryUrl(tool.entry)).origin;
  } catch {
    return window.location.origin;
  }
}

function syncContextToIframe(toolId) {
  const frame = iframeRefs.get(toolId);
  if (!frame?.contentWindow) return;
  frame.contentWindow.postMessage(
    { type: MSG_TYPE.CONTEXT_SYNC, payload: { ...globalContext } },
    getIframeTargetOrigin(toolId)
  );
}

function onIframeLoad(toolId) {
  iframeReadyMap[toolId] = true;
  syncContextToIframe(toolId);
}

function broadcastContext() {
  for (const [id] of iframeRefs.entries()) {
    syncContextToIframe(id);
  }
}

watch(
  () => ({ ...globalContext }),
  () => {
    broadcastContext();
  },
  { deep: true }
);

function registerNewTool() {
  const id = `custom-${Date.now()}`;
  const item = {
    id,
    name: newTool.name.trim(),
    category: '动态上架工具',
    loadMode: 'iframe',
    entry: newTool.entry.trim(),
    description: newTool.description.trim() || '动态注册的 iframe 诊断工具',
    stack: 'External / iframe',
  };
  tools.value.push(item);
  showRegisterModal.value = false;
  newTool.name = '';
  openTool(id);
  showToast('portal', 'success', `已动态上架 iframe 工具「${item.name}」`);
}

function handleIframeMessage(event) {
  const data = event.data;
  if (!data || typeof data !== 'object') return;

  if (data.type === MSG_TYPE.IFRAME_READY && data.toolId) {
    iframeReadyMap[data.toolId] = true;
    syncContextToIframe(data.toolId);
  } else if (data.type === MSG_TYPE.REQUEST_CONTEXT && data.toolId) {
    syncContextToIframe(data.toolId);
  } else if (data.type === MSG_TYPE.NAVIGATE_TOOL && data.payload?.toolId) {
    openTool(data.payload.toolId, data.payload.params || {});
  } else if (data.type === MSG_TYPE.GLOBAL_NOTIFY && data.payload) {
    showToast(data.payload.toolId, data.payload.level, data.payload.message);
  } else if (data.type === MSG_TYPE.OPEN_GLOBAL_MODAL && data.payload) {
    globalModal.value = data.payload;
  }
}

function restoreFromUrl() {
  const search = new URLSearchParams(window.location.search);
  const targetTool = search.get('tool');
  if (!targetTool || targetTool === 'overview') return;

  const extraParams = {};
  for (const [k, v] of search.entries()) {
    if (k !== 'tool') extraParams[k] = v;
  }
  openTool(targetTool, Object.keys(extraParams).length > 0 ? extraParams : null, false);
}

onMounted(() => {
  window.addEventListener('message', handleIframeMessage);
  window.addEventListener('popstate', restoreFromUrl);
  restoreFromUrl();
});

onUnmounted(() => {
  window.removeEventListener('message', handleIframeMessage);
  window.removeEventListener('popstate', restoreFromUrl);
});
</script>

<style scoped>
.portal-shell {
  display: flex;
  height: 100vh;
  width: 100vw;
  overflow: hidden;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  background: #f1f5f9;
  color: #0f172a;
}
.portal-shell.dark {
  background: #020617;
  color: #e2e8f0;
}

.sidebar {
  width: 248px;
  flex-shrink: 0;
  background: #0f172a;
  color: #e2e8f0;
  display: flex;
  flex-direction: column;
  border-right: 1px solid #1e293b;
}
.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 16px;
  border-bottom: 1px solid #1e293b;
}
.brand-logo {
  width: 34px;
  height: 34px;
  border-radius: 9px;
  background: #d97706;
  color: #fff;
  font-weight: 800;
  display: grid;
  place-items: center;
  font-size: 16px;
}
.brand-title {
  font-weight: 700;
  font-size: 15px;
}
.brand-sub {
  font-size: 11px;
  color: #94a3b8;
}
.menu-scroll {
  flex: 1;
  overflow-y: auto;
  padding: 12px 10px;
}
.menu-group {
  margin-bottom: 16px;
}
.menu-category {
  font-size: 11px;
  color: #64748b;
  padding: 0 8px 6px;
  font-weight: 600;
}
.menu-item {
  width: 100%;
  text-align: left;
  background: transparent;
  border: 1px solid transparent;
  color: #cbd5e1;
  padding: 9px 10px;
  border-radius: 8px;
  cursor: pointer;
  margin-bottom: 4px;
  transition: background 0.15s;
}
.menu-item:hover {
  background: #1e293b;
}
.menu-item.active {
  background: #1d4ed8;
  color: #fff;
}
.menu-item-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
}
.menu-name {
  font-size: 13px;
  font-weight: 600;
}
.menu-stack {
  font-size: 11px;
  color: #94a3b8;
  margin-top: 3px;
}
.menu-item.active .menu-stack {
  color: #dbeafe;
}
.mode-badge {
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 999px;
  font-weight: 600;
  white-space: nowrap;
}
.mode-badge.iframe {
  background: #92400e;
  color: #fde68a;
}
.mode-badge.builtin {
  background: #334155;
  color: #e2e8f0;
}
.sidebar-footer {
  padding: 12px;
  border-top: 1px solid #1e293b;
}
.btn-register {
  width: 100%;
  padding: 9px;
  border-radius: 8px;
  border: 1px dashed #475569;
  background: #1e293b;
  color: #e2e8f0;
  cursor: pointer;
  font-size: 12px;
  font-weight: 600;
}
.btn-register:hover {
  border-color: #60a5fa;
  color: #fff;
}

.main-area {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.topbar {
  height: 54px;
  background: #ffffff;
  border-bottom: 1px solid #e2e8f0;
  padding: 0 18px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
}
.dark .topbar {
  background: #0f172a;
  border-bottom-color: #1e293b;
}
.context-controls {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
}
.ctrl-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #64748b;
}
.ctrl-item select {
  padding: 5px 8px;
  border-radius: 6px;
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  color: #0f172a;
  font-size: 12px;
}
.dark .ctrl-item select {
  background: #1e293b;
  border-color: #334155;
  color: #f8fafc;
}
.topbar-right {
  display: flex;
  align-items: center;
  gap: 10px;
}
.url-pill {
  font-size: 11px;
  font-family: ui-monospace, monospace;
  background: #eff6ff;
  color: #1d4ed8;
  border: 1px solid #bfdbfe;
  padding: 3px 8px;
  border-radius: 6px;
}
.dark .url-pill {
  background: #1e3a8a;
  color: #93c5fd;
  border-color: #1d4ed8;
}
.alive-hint {
  font-size: 12px;
  color: #64748b;
}
.theme-toggle {
  padding: 6px 10px;
  border-radius: 7px;
  border: 1px solid #cbd5e1;
  background: #fff;
  color: #1e293b;
  cursor: pointer;
  font-size: 12px;
}
.dark .theme-toggle {
  background: #1e293b;
  border-color: #334155;
  color: #f8fafc;
}

.tabbar {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px 0;
  background: #e2e8f0;
  border-bottom: 1px solid #cbd5e1;
  overflow-x: auto;
  flex-shrink: 0;
}
.dark .tabbar {
  background: #0f172a;
  border-bottom-color: #1e293b;
}
.tab-item {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 7px 12px;
  border-radius: 8px 8px 0 0;
  background: #cbd5e1;
  color: #334155;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  user-select: none;
}
.dark .tab-item {
  background: #1e293b;
  color: #94a3b8;
}
.tab-item.active {
  background: #f8fafc;
  color: #0f172a;
}
.dark .tab-item.active {
  background: #020617;
  color: #f8fafc;
}
.dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #f59e0b;
}
.dot.ready {
  background: #22c55e;
}
.tab-action {
  background: transparent;
  border: none;
  color: inherit;
  cursor: pointer;
  font-size: 13px;
  line-height: 1;
  padding: 0 2px;
  opacity: 0.75;
}
.tab-action:hover {
  opacity: 1;
}

.workspace {
  flex: 1;
  position: relative;
  overflow: auto;
}
.iframe-container {
  width: 100%;
  height: 100%;
  position: relative;
}
.iframe-loading {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: rgba(248, 250, 252, 0.9);
  color: #475569;
  font-size: 13px;
  z-index: 10;
}
.dark .iframe-loading {
  background: rgba(15, 23, 42, 0.9);
  color: #cbd5e1;
}
.tool-iframe {
  width: 100%;
  height: 100%;
  border: none;
  display: block;
}

.builtin-view {
  padding: 24px;
  max-width: 1080px;
  margin: 0 auto;
}
.hero-card {
  background: #fff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 22px 24px;
  margin-bottom: 18px;
}
.dark .hero-card {
  background: #0f172a;
  border-color: #1e293b;
}
.hero-card h1 {
  margin: 0 0 8px;
  font-size: 20px;
}
.hero-card p {
  margin: 0;
  color: #475569;
  font-size: 14px;
  line-height: 1.6;
}
.dark .hero-card p {
  color: #94a3b8;
}
.arch-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 14px;
  margin-bottom: 18px;
}
.arch-card {
  background: #fff;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.dark .arch-card {
  background: #0f172a;
  border-color: #1e293b;
}
.arch-card-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.arch-card-head h3 {
  margin: 0;
  font-size: 15px;
}
.arch-desc {
  margin: 0;
  font-size: 13px;
  color: #475569;
}
.dark .arch-desc {
  color: #94a3b8;
}
.arch-meta {
  font-size: 12px;
  color: #64748b;
}
.btn-open {
  margin-top: auto;
  align-self: flex-start;
  padding: 7px 14px;
  border-radius: 7px;
  border: none;
  background: #2563eb;
  color: #fff;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.guide-card {
  background: #fff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 18px 24px;
}
.dark .guide-card {
  background: #0f172a;
  border-color: #1e293b;
}
.guide-card h3 {
  margin: 0 0 10px;
  font-size: 15px;
}
.guide-card ol {
  margin: 0;
  padding-left: 20px;
  font-size: 13px;
  line-height: 1.8;
  color: #334155;
}
.dark .guide-card ol {
  color: #cbd5e1;
}

.global-toast {
  position: fixed;
  right: 22px;
  bottom: 22px;
  background: #0f172a;
  color: #fff;
  padding: 12px 18px;
  border-radius: 9px;
  font-size: 13px;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.25);
  z-index: 2000;
  border-left: 4px solid #22c55e;
}

.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.6);
  display: grid;
  place-items: center;
  z-index: 3000;
}
.modal-box {
  width: min(520px, 92vw);
  background: #fff;
  color: #0f172a;
  border-radius: 12px;
  padding: 20px;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.3);
}
.dark .modal-box {
  background: #1e293b;
  color: #f8fafc;
}
.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}
.modal-header h3 {
  margin: 0;
  font-size: 16px;
}
.modal-x {
  background: transparent;
  border: none;
  font-size: 20px;
  cursor: pointer;
  color: inherit;
}
.modal-body pre {
  white-space: pre-wrap;
  background: #f1f5f9;
  padding: 12px;
  border-radius: 8px;
  font-size: 13px;
  line-height: 1.6;
  margin: 0;
}
.dark .modal-body pre {
  background: #0f172a;
}
.modal-footer {
  margin-top: 16px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.modal-source {
  font-size: 12px;
  color: #64748b;
}
.register-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.register-form label {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 12px;
  font-weight: 600;
}
.register-form input {
  padding: 8px 10px;
  border-radius: 7px;
  border: 1px solid #cbd5e1;
  font-size: 13px;
}
.btn-cancel {
  padding: 7px 14px;
  border-radius: 7px;
  border: 1px solid #cbd5e1;
  background: transparent;
  color: inherit;
  cursor: pointer;
  font-size: 12px;
}
</style>
