/**
 * 统一诊断工具接入 SDK
 * 自动兼容四种运行模式：
 * 1. wujie 微前端子应用模式
 * 2. iframe 嵌套模式（跨服务 / 第三方工具）
 * 3. monorepo 基座源码直引模式（无需独立部署服务）
 * 4. standalone 独立运行模式（方便子团队脱离基座单独本地开发）
 */

export const MSG_TYPE = {
  CONTEXT_SYNC: 'DIAG_CONTEXT_SYNC',
  NAVIGATE_TOOL: 'DIAG_NAVIGATE_TOOL',
  GLOBAL_NOTIFY: 'DIAG_GLOBAL_NOTIFY',
  OPEN_GLOBAL_MODAL: 'DIAG_OPEN_GLOBAL_MODAL',
  REQUEST_CONTEXT: 'DIAG_REQUEST_CONTEXT',
};

const DEFAULT_MOCK_CONTEXT = {
  cluster: 'prod-cn-east-01',
  node: 'node-k8s-worker-04',
  timeRange: '15m',
  theme: 'light',
  operator: 'admin (standalone)',
};

const BRIDGE_KEY = '__DIAG_MONOREPO_BRIDGE__';

/**
 * 供应用中心基座初始化 Monorepo 内部子包的通信桥接器
 */
export function initMonorepoBridge({ getContext, onNavigate, onNotify, onOpenModal }) {
  const ctxListeners = new Set();
  const navListeners = new Map();
  const pendingNavParams = new Map();

  const bridge = {
    getContext,
    subscribeContext(cb) {
      ctxListeners.add(cb);
      return () => ctxListeners.delete(cb);
    },
    subscribeNavParams(toolId, cb) {
      if (!navListeners.has(toolId)) navListeners.set(toolId, new Set());
      navListeners.get(toolId).add(cb);
      if (pendingNavParams.has(toolId)) {
        cb(pendingNavParams.get(toolId));
      }
      return () => navListeners.get(toolId)?.delete(cb);
    },
    getNavParams(toolId) {
      return pendingNavParams.get(toolId) || {};
    },
    emitNavigate(toolId, params) {
      onNavigate?.(toolId, params);
    },
    emitNotify(payload) {
      onNotify?.(payload);
    },
    emitOpenModal(payload) {
      onOpenModal?.(payload);
    },
    syncContext(nextCtx) {
      ctxListeners.forEach((cb) => cb({ ...nextCtx }));
    },
    pushNavParams(toolId, params) {
      pendingNavParams.set(toolId, { ...(params || {}) });
      navListeners.get(toolId)?.forEach((cb) => cb({ ...(params || {}) }));
    },
  };

  if (typeof window !== 'undefined') {
    window[BRIDGE_KEY] = bridge;
  }
  return bridge;
}

export function detectRuntimeMode() {
  if (typeof window !== 'undefined' && window.__POWERED_BY_WUJIE__) {
    return 'wujie';
  }
  if (typeof window !== 'undefined' && window.parent !== window) {
    return 'iframe';
  }
  if (typeof window !== 'undefined' && window[BRIDGE_KEY]) {
    return 'monorepo';
  }
  return 'standalone';
}

export function createToolClient(toolId) {
  const mode = detectRuntimeMode();
  const contextListeners = new Set();
  const navParamsListeners = new Set();

  let currentContext = { ...DEFAULT_MOCK_CONTEXT };
  let currentNavParams = {};

  // 从 URL 读取初始化跳转参数
  if (typeof window !== 'undefined') {
    const search = new URLSearchParams(window.location.search);
    const paramsObj = {};
    for (const [k, v] of search.entries()) {
      paramsObj[k] = v;
    }
    if (Object.keys(paramsObj).length > 0) {
      currentNavParams = paramsObj;
    }
  }

  if (mode === 'wujie') {
    const props = window.$wujie?.props || {};
    if (props.context) {
      currentContext = { ...props.context };
    }
    if (props.navParams) {
      currentNavParams = { ...currentNavParams, ...props.navParams };
    }

    const bus = window.$wujie?.bus;
    if (bus) {
      bus.$on(MSG_TYPE.CONTEXT_SYNC, (ctx) => {
        currentContext = { ...ctx };
        contextListeners.forEach((cb) => cb(currentContext));
      });
      bus.$on(`${MSG_TYPE.NAVIGATE_TOOL}:${toolId}`, (params) => {
        currentNavParams = { ...(params || {}) };
        navParamsListeners.forEach((cb) => cb(currentNavParams));
      });
    }
  } else if (mode === 'iframe') {
    const onMessage = (event) => {
      const data = event.data;
      if (!data || typeof data !== 'object') return;
      if (data.type === MSG_TYPE.CONTEXT_SYNC && data.payload) {
        currentContext = { ...data.payload };
        contextListeners.forEach((cb) => cb(currentContext));
      }
      if (data.type === MSG_TYPE.NAVIGATE_TOOL && data.payload?.toolId === toolId) {
        currentNavParams = { ...(data.payload.params || {}) };
        navParamsListeners.forEach((cb) => cb(currentNavParams));
      }
    };
    window.addEventListener('message', onMessage);
    // 主动向父窗口请求最新上下文
    window.parent.postMessage({ type: MSG_TYPE.REQUEST_CONTEXT, toolId }, '*');
  } else if (mode === 'monorepo') {
    const bridge = window[BRIDGE_KEY];
    currentContext = { ...bridge.getContext() };
    currentNavParams = { ...currentNavParams, ...bridge.getNavParams(toolId) };
    bridge.subscribeContext((ctx) => {
      currentContext = { ...ctx };
      contextListeners.forEach((cb) => cb(currentContext));
    });
    bridge.subscribeNavParams(toolId, (params) => {
      currentNavParams = { ...(params || {}) };
      navParamsListeners.forEach((cb) => cb(currentNavParams));
    });
  }

  return {
    mode,
    getContext() {
      return currentContext;
    },
    getNavParams() {
      return currentNavParams;
    },
    onContextChange(cb) {
      contextListeners.add(cb);
      cb(currentContext);
      return () => contextListeners.delete(cb);
    },
    onNavParams(cb) {
      navParamsListeners.add(cb);
      if (Object.keys(currentNavParams).length > 0) {
        cb(currentNavParams);
      }
      return () => navParamsListeners.delete(cb);
    },
    /** 联动跳转到另一个诊断工具并携带参数 */
    navigateToTool(targetToolId, params = {}) {
      if (mode === 'wujie') {
        window.$wujie?.bus?.$emit(MSG_TYPE.NAVIGATE_TOOL, { toolId: targetToolId, params });
      } else if (mode === 'iframe') {
        window.parent.postMessage(
          { type: MSG_TYPE.NAVIGATE_TOOL, payload: { toolId: targetToolId, params } },
          '*'
        );
      } else if (mode === 'monorepo') {
        window[BRIDGE_KEY]?.emitNavigate(targetToolId, params);
      } else {
        alert(`[Standalone 模拟] 联动跳转到工具 "${targetToolId}"，参数：${JSON.stringify(params)}`);
      }
    },
    /** 触发应用中心全局提示 */
    notify(level, message) {
      if (mode === 'wujie') {
        window.$wujie?.bus?.$emit(MSG_TYPE.GLOBAL_NOTIFY, { toolId, level, message });
      } else if (mode === 'iframe') {
        window.parent.postMessage(
          { type: MSG_TYPE.GLOBAL_NOTIFY, payload: { toolId, level, message } },
          '*'
        );
      } else if (mode === 'monorepo') {
        window[BRIDGE_KEY]?.emitNotify({ toolId, level, message });
      } else {
        console.log(`[Standalone Notify][${level}]`, message);
      }
    },
    /** 请求应用中心弹出全局弹窗 */
    openGlobalModal(title, content, meta = {}) {
      if (mode === 'wujie') {
        window.$wujie?.bus?.$emit(MSG_TYPE.OPEN_GLOBAL_MODAL, { toolId, title, content, meta });
      } else if (mode === 'iframe') {
        window.parent.postMessage(
          { type: MSG_TYPE.OPEN_GLOBAL_MODAL, payload: { toolId, title, content, meta } },
          '*'
        );
      } else if (mode === 'monorepo') {
        window[BRIDGE_KEY]?.emitOpenModal({ toolId, title, content, meta });
      } else {
        alert(`[Standalone Modal] ${title}\n\n${content}`);
      }
    },
  };
}
