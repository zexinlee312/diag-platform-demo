<template>
  <div class="layout-root">
    <!-- 参照参考工程 SideNav：支持 240px Drawer 与 80px M3 Navigation Rail 平滑切换 + 悬浮二级菜单 -->
    <SideNav
      :menu-tree="menuTree"
      :menu-version="menuVersion"
      :active-ids="activeMenuIds"
      :expanded-map="expandedMap"
      @toggle-group="toggleGroupExpand"
      @select-menu="dispatchMenuAction"
      @open-config="openMenuConfigDebugger"
    />

    <div class="workspace-column">
      <!-- 参照参考工程 TopBar：上下文筛选 + 刷新/配置/保活徽章 + M3 胶囊明暗切换 + 用户菜单 -->
      <TopBar
        :alive-count="openTabs.length"
        :max-alive="MAX_ALIVE_TABS"
        @reload-menus="reloadMenus"
        @open-config="openMenuConfigDebugger"
        @reset-menus="handleResetMenus"
      />

      <main class="main-canvas">
        <!-- 面包屑 + M3 胶囊页签切换栏 -->
        <div class="canvas-header">
          <PageBreadcrumb :menu-tree="menuTree" :active-id="activeToolId" />

          <div class="tab-strip" role="tablist" aria-label="已打开诊断工具页签">
            <div
              v-for="tab in openTabs"
              :key="tab.id"
              role="tab"
              :aria-selected="activeToolId === tab.id"
              class="tab-pill"
              :class="{ 'tab-pill-active': activeToolId === tab.id }"
              @click="activeToolId = tab.id"
            >
              <span class="tab-pill-title">{{ tab.title }}</span>
              <span class="tab-pill-mode">{{ modeLabel(tab.runtime?.mode) }}</span>
              <button
                v-if="openTabs.length > 1"
                type="button"
                class="tab-pill-close"
                title="关闭并释放实例内存"
                @click.stop="closeTab(tab.id)"
              >
                <el-icon :size="12"><Close /></el-icon>
              </button>
            </div>
          </div>
        </div>

        <!-- 主面板区域（对齐 MemberPage.module.scss 的 M3 圆角卡片容器） -->
        <div class="workspace-panel">
          <template v-for="tab in openTabs" :key="tab.id">
            <!-- 1. 内置应用中心概览 -->
            <section
              v-if="tab.runtime?.mode === 'builtin'"
              v-show="activeToolId === tab.id"
              class="builtin-view"
            >
              <div class="hero-surface">
                <div class="hero-copy">
                  <span class="hero-eyebrow">Material Design 3 · Element Plus · Vue 3</span>
                  <h2 class="hero-title">统一诊断应用中心</h2>
                  <p class="hero-desc">
                    基于参考工程的 <b>Navigation Drawer / Rail 双态侧栏 + Tonal Surface</b> 规范打造，菜单树完全由后端元数据驱动，按需调度 <code>Monorepo</code>、<code>Wujie 微前端</code> 与 <code>iframe</code> 三类诊断工具。
                  </p>
                </div>
                <div class="hero-actions">
                  <el-button type="primary" @click="openMenuConfigDebugger">
                    打开菜单配置调试器
                  </el-button>
                  <el-button @click="reloadMenus">刷新后端菜单</el-button>
                </div>
              </div>

              <div class="arch-grid">
                <div
                  v-for="item in flatMenuItems.filter((i) => i.id !== 'overview')"
                  :key="item.id"
                  class="m3-card"
                >
                  <div class="m3-card-head">
                    <div class="m3-card-title-row">
                      <MenuIcon :name="item.icon" :size="18" />
                      <h3 class="m3-card-title">{{ item.title }}</h3>
                    </div>
                    <el-tag size="small" round :type="elTagType(item)">
                      {{ itemBadgeText(item) }}
                    </el-tag>
                  </div>
                  <p class="m3-card-desc">{{ item.subtitle || item.action?.type }}</p>
                  <div class="m3-card-meta">
                    <span>行为: <code>{{ item.action?.type || 'open_tab' }}</code></span>
                    <span v-if="item.runtime?.mode">
                      · 模式: <code>{{ item.runtime.mode }}</code>
                    </span>
                  </div>
                  <div class="m3-card-actions">
                    <el-button type="primary" plain size="small" @click="dispatchMenuAction(item)">
                      触发交互 →
                    </el-button>
                  </div>
                </div>
              </div>

              <div class="guide-surface">
                <h3 class="guide-title">交互与规范验证点</h3>
                <ol class="guide-list">
                  <li>
                    <b>侧栏双态平滑切换</b>：鼠标悬停左侧边栏右边缘会出现折叠按钮，点击可切换至 <code>80px Navigation Rail</code> 模式；收起后悬停/点击「运维与外部集成」可弹出悬浮二级菜单。
                  </li>
                  <li>
                    <b>Element Plus + Material 3 主题同步</b>：点击右上角胶囊开关切换明/暗主题，基座、Element Plus 组件与所有嵌入子工具同步切换。
                  </li>
                  <li>
                    <b>4 种数据驱动交互行为</b>：支持工作区页签（<code>open_tab</code>）、右侧抽屉（<code>open_drawer</code> 打开 Web 终端）、变量插值外链（<code>external_link</code>）与二次确认指令（<code>dispatch_command</code>）。
                  </li>
                  <li>
                    <b>三层接入全链路联动</b>：打开「节点健康体检 (Monorepo)」点击联动 →「日志检索诊断 (Vue 3 Wujie)」点击 Trace →「链路与指标诊断 (React 18 Wujie)」。
                  </li>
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
              v-if="
                activeTab?.runtime?.mode === 'monorepo' &&
                MONOREPO_COMPONENT_MAP[activeTab.runtime?.componentKey]
              "
              :key="activeTab.id"
            />
            <div v-else-if="activeTab?.runtime?.mode === 'monorepo'" class="fallback-card">
              <h3>未找到对应的 Monorepo 子包组件</h3>
              <p>
                后端菜单下发的 <code>componentKey: "{{ activeTab.runtime?.componentKey }}"</code> 未在基座注册，可将配置模式切换为 <code>iframe</code> 兜底。
              </p>
            </div>
          </KeepAlive>
        </div>
      </main>
    </div>

    <!-- 右侧抽屉容器（Element Plus Drawer，支持 action.type === 'open_drawer'） -->
    <el-drawer
      v-model="drawerVisible"
      :size="drawerTool?.action?.drawerWidth || '640px'"
      destroy-on-close
      @closed="onDrawerClosed"
    >
      <template #header>
        <div v-if="drawerTool" class="drawer-head">
          <MenuIcon :name="drawerTool.icon" :size="18" />
          <span class="drawer-title">{{ drawerTool.title }}</span>
          <el-tag size="small" round :type="elTagType(drawerTool)">
            {{ itemBadgeText(drawerTool) }}
          </el-tag>
        </div>
      </template>

      <div v-if="drawerTool" class="drawer-content">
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
          :is="MONOREPO_COMPONENT_MAP[drawerTool.runtime?.componentKey]"
          v-else-if="
            drawerTool.runtime?.mode === 'monorepo' &&
            MONOREPO_COMPONENT_MAP[drawerTool.runtime?.componentKey]
          "
        />
        <div v-else class="fallback-card">
          <h3>暂不支持的抽屉运行时: {{ drawerTool.runtime?.mode }}</h3>
        </div>
      </div>
    </el-drawer>

    <!-- 全局模态弹窗（Element Plus Dialog，供微前端/Monorepo/iframe 子工具请求顶层弹出） -->
    <el-dialog
      v-model="globalModalVisible"
      :title="globalModal?.title || '全局信息'"
      width="540px"
      destroy-on-close
    >
      <pre v-if="globalModal" class="modal-pre">{{ globalModal.content }}</pre>
      <template #footer>
        <div class="dialog-footer">
          <span v-if="globalModal" class="dialog-source">来源: {{ globalModal.toolId }}</span>
          <el-button type="primary" @click="globalModalVisible = false">关闭</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 后台菜单配置调试器（Element Plus Dialog） -->
    <el-dialog
      v-model="showMenuConfigModal"
      title="后台菜单配置调试器 (Mock API 数据驱动)"
      width="760px"
    >
      <div class="preset-row">
        <el-button size="small" @click="presetTerminalAsTab">
          预设1: 把「Web终端」改为 open_tab
        </el-button>
        <el-button size="small" @click="presetLogAsIframe">
          预设2: 把「日志诊断」切为 iframe 模式
        </el-button>
        <el-button size="small" @click="presetAppendRemoteIconItem">
          预设3: 新增远程图标工具
        </el-button>
        <el-button size="small" @click="presetResetDefault">恢复默认菜单</el-button>
      </div>

      <el-input
        v-model="menuJsonDraft"
        type="textarea"
        :rows="14"
        class="json-textarea"
        spellcheck="false"
      />
      <div v-if="jsonDraftError" class="json-error">{{ jsonDraftError }}</div>

      <template #footer>
        <div class="dialog-footer">
          <span class="dialog-source">应用后左侧菜单树与面包屑将无刷新热更新</span>
          <div style="display: flex; gap: 8px">
            <el-button @click="showMenuConfigModal = false">取消</el-button>
            <el-button type="primary" @click="applyMenuJsonDraft">应用并热更新菜单</el-button>
          </div>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, defineAsyncComponent, onMounted, onUnmounted, reactive, ref, watch } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Close } from '@element-plus/icons-vue';
import WujieVue from 'wujie-vue3';
import { MSG_TYPE, initMonorepoBridge } from '@diag/sdk';
import { globalContext } from '@/composables/useAppState';
import SideNav from '@/layouts/components/SideNav/SideNav.vue';
import TopBar from '@/layouts/components/TopBar/TopBar.vue';
import PageBreadcrumb from '@/layouts/components/PageBreadcrumb/PageBreadcrumb.vue';
import MenuIcon from '@/menu/MenuIcon.vue';
import {
  fetchPortalMenus,
  interpolateUrl,
  isSafeHttpUrl,
  normalizeAndIndexMenus,
  resetMockMenus,
  updateMockMenus,
} from '@/menu/mockMenuApi';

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
const navParamsMap = reactive({});

const drawerVisible = ref(false);
const drawerTool = ref(null);

const globalModal = ref(null);
const globalModalVisible = computed({
  get: () => Boolean(globalModal.value),
  set: (val) => {
    if (!val) globalModal.value = null;
  },
});

const showMenuConfigModal = ref(false);
const menuJsonDraft = ref('');
const jsonDraftError = ref('');

const iframeRefs = new Map();

function setIframeRef(id, el) {
  if (el) {
    iframeRefs.set(id, el);
  } else {
    iframeRefs.delete(id);
  }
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
  const list = [];
  for (const node of menuIndex.value.values()) {
    if (node.type === 'item') list.push(node);
  }
  return list;
});

const monorepoBridge = initMonorepoBridge({
  getContext: () => ({ ...globalContext }),
  onNavigate: (toolId, params) => navigateById(toolId, params),
  onNotify: ({ toolId, level, message }) => showNotify(toolId, level, message),
  onOpenModal: (payload) => {
    globalModal.value = payload;
  },
});

function modeLabel(mode) {
  if (mode === 'monorepo') return 'Monorepo';
  if (mode === 'wujie') return '微前端';
  if (mode === 'iframe') return 'iframe';
  return '基座';
}

function itemBadgeText(item) {
  if (item.runtime?.mode) return modeLabel(item.runtime.mode);
  if (item.action?.type === 'external_link') return '外链';
  if (item.action?.type === 'dispatch_command') return '指令';
  return '动作';
}

function elTagType(item) {
  const mode = item.runtime?.mode;
  if (mode === 'monorepo') return 'primary';
  if (mode === 'wujie') return 'success';
  if (mode === 'iframe') return 'warning';
  if (item.action?.type === 'external_link') return 'info';
  return 'info';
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

function showNotify(toolId, level, message) {
  const type = ['success', 'warning', 'info', 'error'].includes(level) ? level : 'info';
  ElMessage({
    type,
    message: `[${toolId}] ${message}`,
    duration: 3200,
    offset: 72,
  });
}

/** 统一菜单动作分发器 */
async function dispatchMenuAction(menuNode, overrideParams = null) {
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
    drawerVisible.value = true;
  } else if (action.type === 'external_link') {
    const finalUrl = interpolateUrl(action.url, globalContext);
    if (!isSafeHttpUrl(finalUrl)) {
      ElMessage.error(`已拦截不安全的外链协议: ${finalUrl}`);
      return;
    }
    window.open(finalUrl, action.target || '_blank', 'noopener,noreferrer');
    ElMessage.info(`已打开外部链接: ${finalUrl}`);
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

function navigateById(toolId, params = null) {
  const node = menuIndex.value.get(toolId);
  if (node) {
    dispatchMenuAction(node, params);
  } else {
    ElMessage.warning(`未在当前菜单配置中找到目标工具: ${toolId}`);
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

function onDrawerClosed() {
  iframeRefs.delete('__drawer__');
  drawerTool.value = null;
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
    ElMessage.success(`已执行指令「${menuNode.title}」(${cmd})`);
  }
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

function handleResetMenus() {
  resetMockMenus();
  reloadMenus();
  ElMessage.success('已恢复默认菜单配置');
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
    ElMessage.success('菜单配置已热更新，左侧菜单已按最新元数据重绘');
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
      shortTitle: '自定义',
      subtitle: '动态新增 · 远程 SVG',
      icon: 'https://api.iconify.design/lucide/cpu.svg',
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
    showNotify(data.payload.toolId, data.payload.level, data.payload.message);
  } else if (data.type === MSG_TYPE.OPEN_GLOBAL_MODAL && data.payload) {
    globalModal.value = data.payload;
  }
}

onMounted(async () => {
  bus.$on(MSG_TYPE.NAVIGATE_TOOL, ({ toolId, params }) => {
    navigateById(toolId, params);
  });
  bus.$on(MSG_TYPE.GLOBAL_NOTIFY, ({ toolId, level, message }) => {
    showNotify(toolId, level, message);
  });
  bus.$on(MSG_TYPE.OPEN_GLOBAL_MODAL, (payload) => {
    globalModal.value = payload;
  });
  window.addEventListener('message', handleIframeMessage);

  await reloadMenus();
});

onUnmounted(() => {
  window.removeEventListener('message', handleIframeMessage);
});
</script>

<style scoped lang="scss">
.layout-root {
  height: 100vh;
  width: 100vw;
  display: flex;
  overflow: hidden;
  background-color: $color-surface;
}

.workspace-column {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.main-canvas {
  flex: 1;
  min-height: 0;
  padding: $spacing-lg $spacing-2xl $spacing-2xl;
  display: flex;
  flex-direction: column;
  gap: $spacing-md;
}

.canvas-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: $spacing-md;
  flex-shrink: 0;
}

.tab-strip {
  display: flex;
  align-items: center;
  gap: $spacing-xs;
  overflow-x: auto;
  padding: 2px;
}

.tab-pill {
  @include focus-ring;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px $spacing-md;
  border-radius: $radius-full;
  background-color: $color-surface-container;
  border: 1px solid $color-outline-variant;
  color: $color-on-surface-variant;
  @include text-label-md;
  cursor: pointer;
  user-select: none;
  transition:
    background-color $motion-duration-fast $motion-easing-standard,
    color $motion-duration-fast $motion-easing-standard,
    border-color $motion-duration-fast $motion-easing-standard;

  &:hover {
    background-color: $color-surface-container-high;
    color: $color-on-surface;
  }
}

.tab-pill-active {
  background-color: $color-primary-container;
  border-color: $color-primary-container;
  color: $color-on-primary-container;

  &:hover {
    background-color: $color-primary-container;
    color: $color-on-primary-container;
  }
}

.tab-pill-mode {
  font-size: 10px;
  opacity: 0.78;
}

.tab-pill-close {
  @include flex-center;
  width: 16px;
  height: 16px;
  border: none;
  border-radius: $radius-full;
  background: transparent;
  color: inherit;
  cursor: pointer;
  padding: 0;

  &:hover {
    background-color: rgba(0, 0, 0, 0.1);
  }
}

// 参照 MemberPage.module.scss 的 M3 圆角工作区面板
.workspace-panel {
  flex: 1;
  min-height: 0;
  background-color: $color-background;
  border-radius: $radius-xl;
  border: 1px solid $color-outline-variant;
  box-shadow: $shadow-card;
  overflow: auto;
  display: flex;
  flex-direction: column;
}

.micro-container,
.iframe-container {
  width: 100%;
  height: 100%;
  flex: 1;
}

.tool-iframe {
  width: 100%;
  height: 100%;
  border: none;
  display: block;
}

// 遵循 MD3 宽屏阅读最大宽度约束 (840-1040dp)
.builtin-view {
  width: 100%;
  max-width: 1040px;
  margin: 0 auto;
  padding: $spacing-2xl;
  display: flex;
  flex-direction: column;
  gap: $spacing-xl;
}

.hero-surface {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: $spacing-lg;
  padding: $spacing-2xl;
  border-radius: $radius-lg;
  background-color: $color-surface-container;
  border: 1px solid $color-outline-variant;
}

.hero-copy {
  flex: 1;
  min-width: 260px;
}

.hero-eyebrow {
  display: inline-block;
  padding: 2px $spacing-sm;
  border-radius: $radius-full;
  background-color: $color-primary-container;
  color: $color-on-primary-container;
  @include text-label-sm;
  margin-bottom: $spacing-sm;
}

.hero-title {
  margin: 0 0 $spacing-xs;
  @include text-headline-md;
  color: $color-on-surface;
}

.hero-desc {
  margin: 0;
  @include text-body-md;
  color: $color-on-surface-variant;
}

.hero-actions {
  display: flex;
  gap: $spacing-sm;
  flex-wrap: wrap;
}

.arch-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
  gap: $spacing-lg;
}

.m3-card {
  padding: $spacing-lg;
  border-radius: $radius-md;
  background-color: $color-surface;
  border: 1px solid $color-outline-variant;
  display: flex;
  flex-direction: column;
  gap: $spacing-sm;
  transition:
    background-color $motion-duration-fast $motion-easing-standard,
    border-color $motion-duration-fast $motion-easing-standard;

  &:hover {
    background-color: $color-surface-container;
    border-color: $color-outline;
  }
}

.m3-card-head {
  @include flex-between;
  gap: $spacing-sm;
}

.m3-card-title-row {
  display: flex;
  align-items: center;
  gap: $spacing-sm;
  color: $color-on-surface;
}

.m3-card-title {
  margin: 0;
  @include text-title-md;
}

.m3-card-desc {
  margin: 0;
  @include text-body-sm;
  color: $color-on-surface-variant;
}

.m3-card-meta {
  @include text-label-sm;
  color: $color-on-surface-variant;
}

.m3-card-actions {
  margin-top: auto;
  padding-top: $spacing-xs;
}

.guide-surface {
  padding: $spacing-xl $spacing-2xl;
  border-radius: $radius-lg;
  background-color: $color-surface;
  border: 1px solid $color-outline-variant;
}

.guide-title {
  margin: 0 0 $spacing-md;
  @include text-title-md;
  color: $color-on-surface;
}

.guide-list {
  margin: 0;
  padding-left: $spacing-xl;
  @include text-body-md;
  color: $color-on-surface-variant;
  display: flex;
  flex-direction: column;
  gap: $spacing-xs;
}

.fallback-card {
  margin: $spacing-2xl;
  padding: $spacing-2xl;
  border-radius: $radius-md;
  background-color: $color-warning-container;
  color: $color-on-warning-container;
}

.drawer-head {
  display: flex;
  align-items: center;
  gap: $spacing-sm;
}

.drawer-title {
  @include text-title-md;
  color: $color-on-surface;
}

.drawer-content {
  width: 100%;
  height: calc(100vh - 90px);
}

.modal-pre {
  white-space: pre-wrap;
  background-color: $color-surface-container;
  color: $color-on-surface;
  padding: $spacing-md;
  border-radius: $radius-sm;
  font-size: 13px;
  line-height: 1.6;
  margin: 0;
}

.dialog-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
}

.dialog-source {
  @include text-body-sm;
  color: $color-on-surface-variant;
}

.preset-row {
  display: flex;
  gap: $spacing-sm;
  flex-wrap: wrap;
  margin-bottom: $spacing-md;
}

.json-textarea :deep(textarea) {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  line-height: 1.5;
}

.json-error {
  margin-top: $spacing-sm;
  @include text-body-sm;
  color: $color-error;
}
</style>
