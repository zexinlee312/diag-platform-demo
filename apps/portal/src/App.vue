<template>
  <div class="portal-shell" :class="{ dark: globalContext.theme === 'dark' }">
    <!-- 左侧数据驱动可折叠菜单 -->
    <aside class="sidebar">
      <div class="brand">
        <div class="brand-logo">D</div>
        <div class="brand-meta">
          <div class="brand-title">DiagHub</div>
          <div class="brand-sub">数据驱动菜单 · v{{ menuVersion }}</div>
        </div>
      </div>

      <div class="menu-scroll">
        <MenuTreeNode
          v-for="node in menuTree"
          :key="node.id"
          :node="node"
          :depth="0"
          :active-id="activeToolId"
          :drawer-id="drawerTool?.id || ''"
          :expanded-map="expandedMap"
          @toggle="toggleGroupExpand"
          @select="dispatchMenuAction"
        />
      </div>

      <div class="sidebar-footer">
        <button class="btn-register" @click="openMenuConfigDebugger">
          ⚙ 菜单配置调试器 (Mock JSON)
        </button>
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
          <button class="theme-toggle" @click="reloadMenus" title="模拟重新拉取后端菜单接口">
            ↻ 刷新菜单
          </button>
          <button class="theme-toggle" @click="toggleTheme">
            {{ globalContext.theme === 'dark' ? '☀️ 浅色模式' : '🌙 深色模式' }}
          </button>
        </div>
      </header>

      <!-- 多 Tab 页签栏 -->
      <div class="tabbar">
        <div
          v-for="tab in openTabs"
          :key="tab.id"
          class="tab-item"
          :class="{ active: activeToolId === tab.id }"
          @click="activeToolId = tab.id"
        >
          <span>{{ tab.title }}</span>
          <span class="tab-mode">{{ modeLabel(tab.runtime?.mode) }}</span>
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

      <!-- 主工作区 -->
      <main class="workspace">
        <template v-for="tab in openTabs" :key="tab.id">
          <!-- 1. 内置应用中心概览 -->
          <section
            v-if="tab.runtime?.mode === 'builtin'"
            v-show="activeToolId === tab.id"
            class="builtin-view"
          >
            <div class="hero-card">
              <h1>统一诊断应用中心 · 数据驱动菜单 + 三层接入 Demo</h1>
              <p>
                左侧菜单树（图标、名称、折叠分组、角标、<b>交互行为</b>与<b>运行模式</b>）完全由后端接口数据驱动。点击不同菜单可体验 <code>open_tab</code>、<code>open_drawer</code>、<code>external_link</code> 与 <code>dispatch_command</code> 四种行为。
              </p>
            </div>

            <div class="arch-grid">
              <div class="arch-card" v-for="item in flatMenuItems.filter(i => i.id !== 'overview')" :key="item.id">
                <div class="arch-card-head">
                  <div style="display:flex;align-items:center;gap:8px">
                    <MenuIcon :name="item.icon" />
                    <h3>{{ item.title }}</h3>
                  </div>
                  <span class="mode-badge" :class="itemBadgeClass(item)">{{ itemBadgeText(item) }}</span>
                </div>
                <p class="arch-desc">{{ item.subtitle || item.action?.type }}</p>
                <div class="arch-meta">
                  行为: <code>{{ item.action?.type || 'open_tab' }}</code>
                  <span v-if="item.runtime?.mode"> · 模式: <code>{{ item.runtime.mode }}</code></span>
                </div>
                <div v-if="item.runtime?.entry || item.action?.url" class="arch-meta truncate">
                  目标: <code>{{ item.runtime?.entry || item.action?.url }}</code>
                </div>
                <button class="btn-open" @click="dispatchMenuAction(item)">触发交互 →</button>
              </div>
            </div>

            <div class="guide-card">
              <h3>数据驱动菜单亮点体验指南</h3>
              <ol>
                <li><b>多级可折叠菜单树</b>：点击左侧「运维脚本与外链（二级折叠）」可动态折叠/展开子菜单。</li>
                <li><b>右侧滑出抽屉 (<code>open_drawer</code>)</b>：点击左侧「Web 诊断终端」，它不会切走你当前的日志/链路 Tab，而是从右侧滑出抽屉加载终端，方便边查日志边敲命令。</li>
                <li><b>模板变量外链 &amp; 二次确认指令</b>：点击「一键采集节点快照」触发二次确认执行命令；点击「排障手册 (外链)」会自动插值当前 <code>cluster</code> 和 <code>node</code> 打开。</li>
                <li><b>免发版热更新切换模式</b>：点击左下角 <code>⚙ 菜单配置调试器</code>，可实时把「日志检索诊断」从 <code>wujie</code> 改配成 <code>iframe</code>，或把「Web 诊断终端」改回 <code>open_tab</code>，保存即刻热更新。</li>
              </ol>
            </div>
          </section>

          <!-- 2. Wujie 微前端接入 -->
          <div
            v-else-if="tab.runtime?.mode === 'wujie'"
            v-show="activeToolId === tab.id"
            class="micro-container"
          >
            <WujieVue
              width="100%"
              height="100%"
              :name="tab.id"
              :url="resolveEntryUrl(tab.runtime.entry)"
              :sync="Boolean(tab.runtime.syncRoute)"
              :alive="tab.action?.keepAlive !== false"
              :props="{ context: globalContext, navParams: navParamsMap[tab.id] || {} }"
            />
          </div>

          <!-- 3. iframe 接入 -->
          <div
            v-else-if="tab.runtime?.mode === 'iframe'"
            v-show="activeToolId === tab.id"
            class="iframe-container"
          >
            <iframe
              :ref="(el) => setIframeRef(tab.id, el)"
              :src="resolveIframeUrl(tab.runtime.entry, tab.id)"
              :sandbox="tab.runtime.sandbox || undefined"
              class="tool-iframe"
              title="iframe diagnostic tool"
              @load="syncContextToIframe(tab.id)"
            />
          </div>
        </template>

        <!-- 4. Monorepo 本地子包异步懒加载 + KeepAlive 保活 -->
        <KeepAlive :include="aliveMonorepoNames">
          <component
            :is="MONOREPO_COMPONENT_MAP[activeTab.runtime?.componentKey]"
            v-if="activeTab?.runtime?.mode === 'monorepo' && MONOREPO_COMPONENT_MAP[activeTab.runtime?.componentKey]"
            :key="activeTab.id"
          />
          <div
            v-else-if="activeTab?.runtime?.mode === 'monorepo'"
            class="fallback-card"
          >
            <h3>未找到对应的 Monorepo 子包组件</h3>
            <p>
              后端菜单下发的 <code>componentKey: "{{ activeTab.runtime?.componentKey }}"</code> 未在基座 <code>MONOREPO_COMPONENT_MAP</code> 中注册，请联系前端构建或临时将菜单模式切换为 <code>iframe</code>。
            </p>
          </div>
        </KeepAlive>
      </main>
    </div>

    <!-- 右侧抽屉容器（action.type === 'open_drawer' 时使用，支持边看当前页面边使用辅助工具） -->
    <div v-if="drawerTool" class="drawer-backdrop" @click.self="closeDrawer">
      <section class="drawer-panel" :style="{ width: drawerTool.action?.drawerWidth || '640px' }">
        <header class="drawer-header">
          <div style="display:flex;align-items:center;gap:8px">
            <MenuIcon :name="drawerTool.icon" />
            <strong>{{ drawerTool.title }}</strong>
            <span class="mode-badge" :class="drawerTool.runtime?.mode">{{ modeLabel(drawerTool.runtime?.mode) }}</span>
          </div>
          <button class="modal-x" @click="closeDrawer" title="关闭抽屉">×</button>
        </header>
        <div class="drawer-body">
          <WujieVue
            v-if="drawerTool.runtime?.mode === 'wujie'"
            width="100%"
            height="100%"
            :name="`drawer-${drawerTool.id}`"
            :url="resolveEntryUrl(drawerTool.runtime.entry)"
            :sync="false"
            :alive="false"
            :props="{ context: globalContext, navParams: navParamsMap[drawerTool.id] || {} }"
          />
          <iframe
            v-else-if="drawerTool.runtime?.mode === 'iframe'"
            :ref="(el) => setIframeRef('__drawer__', el)"
            :src="resolveIframeUrl(drawerTool.runtime.entry, drawerTool.id)"
            :sandbox="drawerTool.runtime.sandbox || undefined"
            class="tool-iframe"
            title="drawer iframe tool"
            @load="syncContextToIframe('__drawer__')"
          />
          <component
            v-else-if="drawerTool.runtime?.mode === 'monorepo' && MONOREPO_COMPONENT_MAP[drawerTool.runtime?.componentKey]"
            :is="MONOREPO_COMPONENT_MAP[drawerTool.runtime?.componentKey]"
          />
          <div v-else class="fallback-card">
            <h3>暂不支持的抽屉运行时: {{ drawerTool.runtime?.mode }}</h3>
          </div>
        </div>
      </section>
    </div>

    <!-- 全局 Toast 通知 -->
    <div v-if="toast" class="global-toast" :class="toast.level">
      <span>[{{ toast.toolId }}] {{ toast.message }}</span>
    </div>

    <!-- 全局模态弹窗（供子工具请求弹出） -->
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
          <span class="modal-source">来源: {{ globalModal.toolId }}</span>
          <button class="btn-open" @click="globalModal = null">关闭</button>
        </div>
      </div>
    </div>

    <!-- 指令二次确认弹窗（dispatch_command 使用） -->
    <div v-if="pendingCommand" class="modal-backdrop" @click.self="pendingCommand = null">
      <div class="modal-box">
        <div class="modal-header">
          <h3>执行确认: {{ pendingCommand.title }}</h3>
          <button class="modal-x" @click="pendingCommand = null">×</button>
        </div>
        <div class="modal-body">
          <p style="margin:0;font-size:14px;line-height:1.6">{{ pendingCommand.action.confirmText }}</p>
        </div>
        <div class="modal-footer">
          <button class="btn-cancel" @click="pendingCommand = null">取消</button>
          <button class="btn-open" @click="confirmAndRunCommand">确认执行</button>
        </div>
      </div>
    </div>

    <!-- 后台菜单配置调试器弹窗 -->
    <div v-if="showMenuConfigModal" class="modal-backdrop" @click.self="showMenuConfigModal = false">
      <div class="modal-box modal-wide">
        <div class="modal-header">
          <h3>后台菜单配置调试器 (Mock API 数据驱动)</h3>
          <button class="modal-x" @click="showMenuConfigModal = false">×</button>
        </div>
        <div class="preset-row">
          <button class="btn-preset" @click="presetTerminalAsTab">预设1: 把「Web终端」改为 open_tab</button>
          <button class="btn-preset" @click="presetLogAsIframe">预设2: 把「日志诊断」切换为 iframe 模式</button>
          <button class="btn-preset" @click="presetAppendRemoteIconItem">预设3: 新增远程图标外部工具</button>
          <button class="btn-preset" @click="presetResetDefault">恢复默认菜单</button>
        </div>
        <textarea v-model="menuJsonDraft" class="json-editor" spellcheck="false" />
        <div v-if="jsonDraftError" class="json-error">{{ jsonDraftError }}</div>
        <div class="modal-footer">
          <span class="modal-source">修改后点击应用，左侧菜单立即无刷新热更新</span>
          <div style="display:flex;gap:8px">
            <button class="btn-cancel" @click="showMenuConfigModal = false">取消</button>
            <button class="btn-open" @click="applyMenuJsonDraft">应用并热更新菜单</button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, defineAsyncComponent, onMounted, onUnmounted, reactive, ref, watch } from 'vue';
import WujieVue from 'wujie-vue3';
import { MSG_TYPE, initMonorepoBridge } from '@diag/sdk';
import MenuTreeNode from './menu/MenuTreeNode.vue';
import MenuIcon from './menu/MenuIcon.vue';
import {
  fetchPortalMenus,
  interpolateUrl,
  isSafeHttpUrl,
  normalizeAndIndexMenus,
  resetMockMenus,
  updateMockMenus,
} from './menu/mockMenuApi';

const { bus, destroyApp } = WujieVue;
const MAX_ALIVE_TABS = 5;

const MONOREPO_COMPONENT_MAP = {
  'tool-health': defineAsyncComponent(() => import('@diag/tool-health')),
};

const menuVersion = ref('loading');
const menuTree = ref([]);
const menuIndex = ref(new Map());
const expandedMap = reactive({});

const openTabs = ref([]);
const activeToolId = ref('overview');
const drawerTool = ref(null);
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
  onNavigate: (toolId, params) => navigateById(toolId, params),
  onNotify: ({ toolId, level, message }) => showToast(toolId, level, message),
  onOpenModal: (payload) => {
    globalModal.value = payload;
  },
});

const toast = ref(null);
const globalModal = ref(null);
const pendingCommand = ref(null);

const showMenuConfigModal = ref(false);
const menuJsonDraft = ref('');
const jsonDraftError = ref('');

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
  openTabs.value
    .filter((t) => t.runtime?.mode === 'monorepo' && t.action?.keepAlive !== false)
    .map((t) => t.id)
);

const flatMenuItems = computed(() => {
  const list = [];
  for (const node of menuIndex.value.values()) {
    if (node.type === 'item') list.push(node);
  }
  return list;
});

function modeLabel(mode) {
  if (mode === 'monorepo') return 'Monorepo';
  if (mode === 'wujie') return '微前端';
  if (mode === 'iframe') return 'iframe';
  return '基座';
}

function itemBadgeClass(item) {
  if (item.runtime?.mode) return item.runtime.mode;
  if (item.action?.type === 'external_link') return 'external';
  if (item.action?.type === 'dispatch_command') return 'command';
  return 'builtin';
}

function itemBadgeText(item) {
  if (item.runtime?.mode) return modeLabel(item.runtime.mode);
  if (item.action?.type === 'external_link') return '外链';
  if (item.action?.type === 'dispatch_command') return '指令';
  return '动作';
}

function toggleGroupExpand(groupId) {
  const node = menuIndex.value.get(groupId);
  const current = groupId in expandedMap ? expandedMap[groupId] : node?.defaultExpanded !== false;
  expandedMap[groupId] = !current;
}

function resolveEntryUrl(entry) {
  const interpolated = interpolateUrl(entry, globalContext);
  if (interpolated.startsWith('http://') || interpolated.startsWith('https://')) return interpolated;
  return `${window.location.origin}${interpolated}`;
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

/** 统一菜单动作分发器：菜单点击 & 跨工具跳转共用 */
function dispatchMenuAction(menuNode, overrideParams = null) {
  if (!menuNode || menuNode.type !== 'item') return;
  const action = menuNode.action || { type: 'open_tab' };
  const mergedParams = { ...(action.defaultParams || {}), ...(overrideParams || {}) };

  if (action.type === 'open_tab') {
    openInTab(menuNode, Object.keys(mergedParams).length > 0 ? mergedParams : null);
  } else if (action.type === 'open_drawer') {
    if (Object.keys(mergedParams).length > 0) {
      navParamsMap[menuNode.id] = mergedParams;
    }
    drawerTool.value = menuNode;
  } else if (action.type === 'external_link') {
    const finalUrl = interpolateUrl(action.url, globalContext);
    if (!isSafeHttpUrl(finalUrl)) {
      showToast('portal', 'error', `已拦截不安全的外链协议: ${finalUrl}`);
      return;
    }
    window.open(finalUrl, action.target || '_blank', 'noopener,noreferrer');
    showToast('portal', 'info', `已打开外部链接: ${finalUrl}`);
  } else if (action.type === 'dispatch_command') {
    if (action.confirmText) {
      pendingCommand.value = menuNode;
    } else {
      executeCommand(menuNode);
    }
  }
}

function navigateById(toolId, params = null) {
  const node = menuIndex.value.get(toolId);
  if (node) {
    dispatchMenuAction(node, params);
  } else {
    showToast('portal', 'warn', `未在当前菜单配置中找到目标工具: ${toolId}`);
  }
}

function openInTab(menuNode, params = null) {
  const toolId = menuNode.id;
  if (params) {
    navParamsMap[toolId] = { ...params };
  }

  const existing = openTabs.value.find((t) => t.id === toolId);
  if (!existing) {
    if (openTabs.value.length >= MAX_ALIVE_TABS) {
      const evictCandidate = openTabs.value.find((t) => t.id !== 'overview' && t.id !== activeToolId.value);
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
      monorepoBridge.pushNavParams(toolId, params);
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

function closeTab(toolId) {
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

function closeDrawer() {
  if (!drawerTool.value) return;
  iframeRefs.delete('__drawer__');
  drawerTool.value = null;
}

function confirmAndRunCommand() {
  const node = pendingCommand.value;
  pendingCommand.value = null;
  if (node) executeCommand(node);
}

function executeCommand(menuNode) {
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
    showToast('portal', 'success', `已执行指令「${menuNode.title}」(${cmd})`);
  }
}

function toggleTheme() {
  globalContext.theme = globalContext.theme === 'dark' ? 'light' : 'dark';
}

function syncContextToIframe(refKey) {
  const frame = iframeRefs.get(refKey);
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
  for (const [key] of iframeRefs.entries()) {
    syncContextToIframe(key);
  }
}

watch(
  () => ({ ...globalContext }),
  () => {
    broadcastContext();
  },
  { deep: true }
);

async function reloadMenus() {
  const payload = await fetchPortalMenus();
  menuVersion.value = payload.version;
  const { tree, index } = normalizeAndIndexMenus(payload.menus);
  menuTree.value = tree;
  menuIndex.value = index;

  // 若当前暂无打开的 Tab，默认打开概览或第一个可用项
  if (openTabs.value.length === 0) {
    const first = index.get('overview') || flatMenuItems.value[0];
    if (first) {
      openTabs.value = [first];
      activeToolId.value = first.id;
    }
  } else {
    // 同步已打开 Tab 的最新元数据配置（例如标题变更），不丢现场
    openTabs.value = openTabs.value.map((tab) => index.get(tab.id) || tab);
  }
}

function openMenuConfigDebugger() {
  menuJsonDraft.value = JSON.stringify(menuTree.value, null, 2);
  jsonDraftError.value = '';
  showMenuConfigModal.value = true;
}

function applyMenuJsonDraft() {
  try {
    const parsed = JSON.parse(menuJsonDraft.value);
    if (!Array.isArray(parsed)) {
      jsonDraftError.value = '根节点必须是菜单数组 []';
      return;
    }
    updateMockMenus(parsed);
    showMenuConfigModal.value = false;
    reloadMenus();
    showToast('portal', 'success', '菜单配置已热更新，左侧菜单已按最新元数据重绘');
  } catch (err) {
    jsonDraftError.value = `JSON 格式错误: ${err.message}`;
  }
}

function presetTerminalAsTab() {
  try {
    const parsed = JSON.parse(menuJsonDraft.value);
    const updateNode = (list) => {
      for (const n of list) {
        if (n.id === 'tool-terminal') {
          n.action = { type: 'open_tab', keepAlive: true };
          n.subtitle = '已改为工作区 Tab 打开';
          n.badge = { text: 'TAB', tone: 'info' };
        }
        if (n.children) updateNode(n.children);
      }
    };
    updateNode(parsed);
    menuJsonDraft.value = JSON.stringify(parsed, null, 2);
    jsonDraftError.value = '';
  } catch (err) {
    jsonDraftError.value = err.message;
  }
}

function presetLogAsIframe() {
  try {
    const parsed = JSON.parse(menuJsonDraft.value);
    const updateNode = (list) => {
      for (const n of list) {
        if (n.id === 'tool-log') {
          n.runtime = { mode: 'iframe', entry: '/micro/tool-log/' };
          n.subtitle = '已动态降级为 iframe 模式';
          n.badge = { text: 'IFRAME', tone: 'warn' };
        }
        if (n.children) updateNode(n.children);
      }
    };
    updateNode(parsed);
    menuJsonDraft.value = JSON.stringify(parsed, null, 2);
    jsonDraftError.value = '';
  } catch (err) {
    jsonDraftError.value = err.message;
  }
}

function presetAppendRemoteIconItem() {
  try {
    const parsed = JSON.parse(menuJsonDraft.value);
    parsed.push({
      id: `custom-ext-${Date.now().toString().slice(-4)}`,
      type: 'item',
      title: '远程图标自定义终端',
      subtitle: '动态新增 · 远程 SVG',
      icon: 'https://api.iconify.design/lucide/cpu.svg',
      badge: { text: 'HOT', tone: 'info' },
      order: 99,
      visible: true,
      action: { type: 'open_tab', keepAlive: true },
      runtime: { mode: 'iframe', entry: '/embed/tool-terminal/?node={{node}}' },
    });
    menuJsonDraft.value = JSON.stringify(parsed, null, 2);
    jsonDraftError.value = '';
  } catch (err) {
    jsonDraftError.value = err.message;
  }
}

function presetResetDefault() {
  const payload = resetMockMenus();
  menuJsonDraft.value = JSON.stringify(payload.menus, null, 2);
  jsonDraftError.value = '';
}

function handleIframeMessage(event) {
  const data = event.data;
  if (!data || typeof data !== 'object') return;
  if (data.type === MSG_TYPE.REQUEST_CONTEXT && data.toolId) {
    syncContextToIframe(data.toolId);
    syncContextToIframe('__drawer__');
  } else if (data.type === MSG_TYPE.NAVIGATE_TOOL && data.payload?.toolId) {
    navigateById(data.payload.toolId, data.payload.params || {});
  } else if (data.type === MSG_TYPE.GLOBAL_NOTIFY && data.payload) {
    showToast(data.payload.toolId, data.payload.level, data.payload.message);
  } else if (data.type === MSG_TYPE.OPEN_GLOBAL_MODAL && data.payload) {
    globalModal.value = data.payload;
  }
}

function handleKeydown(event) {
  if (event.key !== 'Escape') return;
  if (showMenuConfigModal.value) {
    showMenuConfigModal.value = false;
  } else if (pendingCommand.value) {
    pendingCommand.value = null;
  } else if (globalModal.value) {
    globalModal.value = null;
  } else if (drawerTool.value) {
    closeDrawer();
  }
}

onMounted(async () => {
  bus.$on(MSG_TYPE.NAVIGATE_TOOL, ({ toolId, params }) => {
    navigateById(toolId, params);
  });
  bus.$on(MSG_TYPE.GLOBAL_NOTIFY, ({ toolId, level, message }) => {
    showToast(toolId, level, message);
  });
  bus.$on(MSG_TYPE.OPEN_GLOBAL_MODAL, (payload) => {
    globalModal.value = payload;
  });
  window.addEventListener('message', handleIframeMessage);
  window.addEventListener('keydown', handleKeydown);

  await reloadMenus();
});

onUnmounted(() => {
  window.removeEventListener('message', handleIframeMessage);
  window.removeEventListener('keydown', handleKeydown);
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
  width: 268px;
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
  flex-shrink: 0;
}
.brand-meta {
  min-width: 0;
}
.brand-title {
  font-weight: 700;
  font-size: 15px;
}
.brand-sub {
  font-size: 11px;
  color: #94a3b8;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.menu-scroll {
  flex: 1;
  overflow-y: auto;
  padding: 10px;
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
  gap: 8px;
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
  gap: 8px;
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
.arch-meta.truncate {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.mode-badge {
  font-size: 10px;
  padding: 2px 7px;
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
.mode-badge.external {
  background: #1e3a8a;
  color: #bfdbfe;
}
.mode-badge.command {
  background: #3f3f46;
  color: #f4f4f5;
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

.fallback-card {
  margin: 24px;
  padding: 24px;
  background: #fff;
  border: 1px dashed #f59e0b;
  border-radius: 10px;
}
.dark .fallback-card {
  background: #1e293b;
}

/* 右侧抽屉 */
.drawer-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.45);
  display: flex;
  justify-content: flex-end;
  z-index: 2500;
}
.drawer-panel {
  height: 100vh;
  max-width: 90vw;
  background: #fff;
  color: #0f172a;
  display: flex;
  flex-direction: column;
  box-shadow: -12px 0 32px rgba(0, 0, 0, 0.25);
}
.dark .drawer-panel {
  background: #0f172a;
  color: #f8fafc;
}
.drawer-header {
  padding: 12px 16px;
  border-bottom: 1px solid #e2e8f0;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.dark .drawer-header {
  border-bottom-color: #1e293b;
}
.drawer-body {
  flex: 1;
  min-height: 0;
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
  z-index: 3500;
  border-left: 4px solid #22c55e;
}
.global-toast.warn {
  border-left-color: #f59e0b;
}
.global-toast.error {
  border-left-color: #ef4444;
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
.modal-box.modal-wide {
  width: min(760px, 94vw);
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
.preset-row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}
.btn-preset {
  padding: 5px 10px;
  border-radius: 6px;
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  color: #1e293b;
  font-size: 12px;
  cursor: pointer;
}
.dark .btn-preset {
  background: #0f172a;
  border-color: #334155;
  color: #e2e8f0;
}
.json-editor {
  width: 100%;
  height: 320px;
  box-sizing: border-box;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  line-height: 1.5;
  padding: 12px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  background: #0f172a;
  color: #e2e8f0;
  resize: vertical;
}
.json-error {
  margin-top: 8px;
  font-size: 12px;
  color: #dc2626;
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
