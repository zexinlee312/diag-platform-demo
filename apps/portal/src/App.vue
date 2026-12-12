<template>
  <div class="portal-shell" :class="{ dark: globalContext.theme === 'dark' }">
    <!-- 左侧统一导航菜单 -->
    <aside class="sidebar">
      <div class="brand">
        <div class="brand-logo">D</div>
        <div>
          <div class="brand-title">DiagHub</div>
          <div class="brand-sub">统一诊断应用中心</div>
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
        <button class="btn-register" @click="showRegisterModal = true">+ 动态注册诊断工具</button>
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
          <span class="alive-hint">保活上限: {{ openTabs.length }}/{{ MAX_ALIVE_TABS }}</span>
          <button class="theme-toggle" @click="toggleTheme">
            {{ globalContext.theme === 'dark' ? '☀️ 浅色模式' : '🌙 深色模式' }}
          </button>
        </div>
      </header>

      <!-- 多 Tab 页签栏（支持状态保活与主动销毁释放内存） -->
      <div class="tabbar">
        <div
          v-for="tab in openTabs"
          :key="tab.id"
          class="tab-item"
          :class="{ active: activeToolId === tab.id }"
          @click="activeToolId = tab.id"
        >
          <span>{{ tab.name }}</span>
          <span class="tab-mode">{{ modeLabel(tab.loadMode) }}</span>
          <button
            v-if="openTabs.length > 1"
            class="tab-close"
            title="关闭并释放子工具内存"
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
              <h1>统一诊断应用中心 · 三层分级混合接入 Demo</h1>
              <p>
                本 Demo 演示了 <b>Monorepo 子包源码直引（异步懒加载） + Wujie 微前端（Vue/React 异构） + iframe（零改造外部工具）</b> 的三层分级架构，所有独立服务通过同域代理聚合在统一门户下。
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
                <div class="arch-meta">入口: <code>{{ tool.entry }}</code></div>
                <button class="btn-open" @click="openTool(tool.id)">打开工具 →</button>
              </div>
            </div>

            <div class="guide-card">
              <h3>推荐验证的 5 个核心架构特性</h3>
              <ol>
                <li><b>Monorepo 零端口懒加载接入</b>：打开「节点健康体检 (Monorepo)」，它直接以工作区子包形式按需加载并用 <code>&lt;KeepAlive&gt;</code> 保活，通过统一 SDK 与微前端/iframe 工具共享同一套通信协议。</li>
                <li><b>全局上下文广播</b>：修改顶部「集群 / 节点 / 深浅主题」，已打开的 Monorepo、Vue 微前端、React 微前端和 iframe 工具会同步响应。</li>
                <li><b>跨接入方式/跨技术栈联动</b>：在「节点健康体检 (Monorepo)」点击 <code>联动排查节点日志</code> 跳到「日志检索诊断 (Vue 3 微前端)」，再点击 <code>排查 Trace</code> 跳到「链路与指标诊断 (React 18 微前端)」。</li>
                <li><b>多 Tab 状态保活与内存释放</b>：各工具内勾选状态、搜索词、笔记在切换 Tab 后完整保留；点击 Tab 上的 <code>×</code> 则销毁对应实例（包含 KeepAlive 缓存）释放内存。</li>
                <li><b>iframe 顶层弹窗突破限制</b>：在「Web 诊断终端 (iframe)」点击「请求主应用弹出全局诊断弹窗」，弹窗会覆盖整个应用中心，突破 iframe 区域遮挡。</li>
              </ol>
            </div>
          </section>

          <!-- 2. Wujie 微前端接入（支持 Vue/React 等异构服务，原生保活） -->
          <div
            v-else-if="tab.loadMode === 'wujie'"
            v-show="activeToolId === tab.id"
            class="micro-container"
          >
            <WujieVue
              width="100%"
              height="100%"
              :name="tab.id"
              :url="resolveEntryUrl(tab.entry)"
              :sync="false"
              :alive="true"
              :props="{ context: globalContext, navParams: navParamsMap[tab.id] || {} }"
            />
          </div>

          <!-- 3. iframe 接入（零改造接入独立/遗留/第三方工具，v-show 保持活跃） -->
          <div
            v-else-if="tab.loadMode === 'iframe'"
            v-show="activeToolId === tab.id"
            class="iframe-container"
          >
            <iframe
              :ref="(el) => setIframeRef(tab.id, el)"
              :src="resolveIframeUrl(tab.entry, tab.id)"
              class="tool-iframe"
              title="iframe diagnostic tool"
              @load="syncContextToIframe(tab.id)"
            />
          </div>
        </template>

        <!-- 4. Monorepo 本地子包异步懒加载 + KeepAlive 保活（由 openTabs 控制销毁） -->
        <KeepAlive :include="aliveMonorepoNames">
          <component
            :is="MONOREPO_COMPONENT_MAP[activeToolId]"
            v-if="activeTab?.loadMode === 'monorepo' && MONOREPO_COMPONENT_MAP[activeToolId]"
            :key="activeToolId"
          />
        </KeepAlive>
      </main>
    </div>

    <!-- 全局 Toast 通知 -->
    <div v-if="toast" class="global-toast" :class="toast.level">
      <span>[{{ toast.toolId }}] {{ toast.message }}</span>
    </div>

    <!-- 全局模态弹窗（供微前端或 iframe 子工具请求弹出，覆盖全屏） -->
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
          <span class="modal-source">来源工具: {{ globalModal.toolId }}</span>
          <button class="btn-open" @click="globalModal = null">关闭</button>
        </div>
      </div>
    </div>

    <!-- 动态注册新工具弹窗 -->
    <div v-if="showRegisterModal" class="modal-backdrop" @click.self="showRegisterModal = false">
      <div class="modal-box">
        <div class="modal-header">
          <h3>动态上架新诊断工具（无需修改基座代码）</h3>
          <button class="modal-x" @click="showRegisterModal = false">×</button>
        </div>
        <form class="register-form" @submit.prevent="registerNewTool">
          <label>
            工具名称
            <input v-model="newTool.name" required placeholder="例如：FlameGraph 性能分析" />
          </label>
          <label>
            接入方式
            <select v-model="newTool.loadMode">
              <option value="iframe">iframe（零改造外部/独立站点）</option>
              <option value="wujie">wujie（微前端应用）</option>
            </select>
          </label>
          <label>
            入口地址 (URL / 代理路径)
            <input v-model="newTool.entry" required placeholder="/embed/tool-terminal/" />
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
import { computed, defineAsyncComponent, onMounted, onUnmounted, reactive, ref, watch } from 'vue';
import WujieVue from 'wujie-vue3';
import { MSG_TYPE, initMonorepoBridge } from '@diag/sdk';
import { INITIAL_TOOL_REGISTRY } from './registry';

const { bus, destroyApp } = WujieVue;
const MAX_ALIVE_TABS = 5;

// Monorepo 本地子包注册映射：异步懒加载，打开对应菜单时才下载渲染
const MONOREPO_COMPONENT_MAP = {
  'tool-health': defineAsyncComponent(() => import('@diag/tool-health')),
};

const tools = ref([...INITIAL_TOOL_REGISTRY]);
const openTabs = ref([INITIAL_TOOL_REGISTRY[0]]);
const activeToolId = ref('overview');
const navParamsMap = reactive({});

const globalContext = reactive({
  cluster: 'prod-cn-east-01',
  node: 'node-k8s-worker-04',
  timeRange: '15m',
  theme: 'light',
  operator: 'platform-admin',
});

const monorepoBridge = initMonorepoBridge({
  getContext: () => ({ ...globalContext }),
  onNavigate: (toolId, params) => openTool(toolId, params),
  onNotify: ({ toolId, level, message }) => showToast(toolId, level, message),
  onOpenModal: (payload) => {
    globalModal.value = payload;
  },
});

const toast = ref(null);
const globalModal = ref(null);
const showRegisterModal = ref(false);
const newTool = reactive({
  name: '',
  loadMode: 'iframe',
  entry: '/embed/tool-terminal/',
  description: '通过配置中心动态注册的诊断工具',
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

const activeTab = computed(() => openTabs.value.find((t) => t.id === activeToolId.value));
const aliveMonorepoNames = computed(() =>
  openTabs.value.filter((t) => t.loadMode === 'monorepo').map((t) => t.id)
);

const groupedTools = computed(() => {
  const map = new Map();
  for (const t of tools.value) {
    if (!map.has(t.category)) map.set(t.category, []);
    map.get(t.category).push(t);
  }
  return Array.from(map.entries()).map(([category, items]) => ({ category, items }));
});

function modeLabel(mode) {
  if (mode === 'monorepo') return 'Monorepo';
  if (mode === 'wujie') return '微前端';
  if (mode === 'iframe') return 'iframe';
  return '基座';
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

function showToast(toolId, level, message) {
  toast.value = { toolId, level, message };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.value = null;
  }, 3500);
}

function openTool(toolId, params = null) {
  const target = tools.value.find((t) => t.id === toolId);
  if (!target) return;

  if (params) {
    navParamsMap[toolId] = { ...params };
  }

  const existing = openTabs.value.find((t) => t.id === toolId);
  if (!existing) {
    // 超过保活上限时，按简单 LRU 淘汰最早打开的非 overview Tab，防止重型诊断工具内存溢出
    if (openTabs.value.length >= MAX_ALIVE_TABS) {
      const evictCandidate = openTabs.value.find((t) => t.id !== 'overview' && t.id !== activeToolId.value);
      if (evictCandidate) {
        closeTab(evictCandidate.id);
      }
    }
    openTabs.value.push(target);
  }

  activeToolId.value = toolId;

  // 若子工具已经挂载，实时下发联动参数
  if (params) {
    if (target.loadMode === 'monorepo') {
      monorepoBridge.pushNavParams(toolId, params);
    } else if (target.loadMode === 'wujie') {
      bus.$emit(`${MSG_TYPE.NAVIGATE_TOOL}:${toolId}`, params);
    } else if (target.loadMode === 'iframe') {
      const frame = iframeRefs.get(toolId);
      frame?.contentWindow?.postMessage(
        { type: MSG_TYPE.NAVIGATE_TOOL, payload: { toolId, params } },
        '*'
      );
    }
  }
}

function closeTab(toolId) {
  const idx = openTabs.value.findIndex((t) => t.id === toolId);
  if (idx === -1) return;
  const [removed] = openTabs.value.splice(idx, 1);
  if (removed.loadMode === 'wujie') {
    destroyApp(removed.id);
  }
  if (activeToolId.value === toolId) {
    const fallback = openTabs.value[Math.max(0, idx - 1)];
    activeToolId.value = fallback ? fallback.id : 'overview';
  }
}

function toggleTheme() {
  globalContext.theme = globalContext.theme === 'dark' ? 'light' : 'dark';
}

function syncContextToIframe(toolId) {
  const frame = iframeRefs.get(toolId);
  if (!frame?.contentWindow) return;
  frame.contentWindow.postMessage(
    { type: MSG_TYPE.CONTEXT_SYNC, payload: { ...globalContext } },
    '*'
  );
}

function broadcastContext() {
  const snapshot = { ...globalContext };
  monorepoBridge.syncContext(snapshot);
  bus.$emit(MSG_TYPE.CONTEXT_SYNC, snapshot);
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
    loadMode: newTool.loadMode,
    entry: newTool.entry.trim(),
    description: newTool.description.trim() || '动态注册诊断工具',
    stack: newTool.loadMode === 'iframe' ? 'External / iframe' : 'Micro-Frontend',
  };
  tools.value.push(item);
  showRegisterModal.value = false;
  newTool.name = '';
  openTool(id);
  showToast('portal', 'success', `已动态上架工具「${item.name}」`);
}

function handleIframeMessage(event) {
  const data = event.data;
  if (!data || typeof data !== 'object') return;
  if (data.type === MSG_TYPE.REQUEST_CONTEXT && data.toolId) {
    syncContextToIframe(data.toolId);
  } else if (data.type === MSG_TYPE.NAVIGATE_TOOL && data.payload?.toolId) {
    openTool(data.payload.toolId, data.payload.params || {});
  } else if (data.type === MSG_TYPE.GLOBAL_NOTIFY && data.payload) {
    showToast(data.payload.toolId, data.payload.level, data.payload.message);
  } else if (data.type === MSG_TYPE.OPEN_GLOBAL_MODAL && data.payload) {
    globalModal.value = data.payload;
  }
}

onMounted(() => {
  bus.$on(MSG_TYPE.NAVIGATE_TOOL, ({ toolId, params }) => {
    openTool(toolId, params);
  });
  bus.$on(MSG_TYPE.GLOBAL_NOTIFY, ({ toolId, level, message }) => {
    showToast(toolId, level, message);
  });
  bus.$on(MSG_TYPE.OPEN_GLOBAL_MODAL, (payload) => {
    globalModal.value = payload;
  });
  window.addEventListener('message', handleIframeMessage);
});

onUnmounted(() => {
  window.removeEventListener('message', handleIframeMessage);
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
  background: #2563eb;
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
.mode-badge.monorepo {
  background: #581c87;
  color: #e9d5ff;
}
.mode-badge.wujie {
  background: #065f46;
  color: #6ee7b7;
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
.tab-mode {
  font-size: 10px;
  opacity: 0.7;
}
.tab-close {
  background: transparent;
  border: none;
  color: inherit;
  cursor: pointer;
  font-size: 14px;
  line-height: 1;
  padding: 0 2px;
}

.workspace {
  flex: 1;
  position: relative;
  overflow: auto;
}
.micro-container,
.iframe-container {
  width: 100%;
  height: 100%;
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
.register-form input,
.register-form select {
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
