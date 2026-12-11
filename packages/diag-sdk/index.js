/**
 * 纯 iframe 架构统一接入 SDK
 * 运行模式：
 * 1. iframe 嵌套模式：通过 postMessage 与应用中心基座进行握手、上下文同步、跨工具联动与顶层弹窗调用
 * 2. standalone 独立运行模式：子工具脱离基座直接访问时使用本地 Mock 上下文，方便独立开发调试
 */

export const MSG_TYPE = {
  IFRAME_READY: 'DIAG_IFRAME_READY',
  REQUEST_CONTEXT: 'DIAG_REQUEST_CONTEXT',
  CONTEXT_SYNC: 'DIAG_CONTEXT_SYNC',
  NAVIGATE_TOOL: 'DIAG_NAVIGATE_TOOL',
  GLOBAL_NOTIFY: 'DIAG_GLOBAL_NOTIFY',
  OPEN_GLOBAL_MODAL: 'DIAG_OPEN_GLOBAL_MODAL',
};

const DEFAULT_MOCK_CONTEXT = {
  cluster: 'prod-cn-east-01',
  node: 'node-k8s-worker-04',
  timeRange: '15m',
  theme: 'light',
  operator: 'admin (standalone)',
};

export function detectRuntimeMode() {
  if (typeof window !== 'undefined' && window.parent !== window) {
    return 'iframe';
  }
  return 'standalone';
}

export function createToolClient(toolId) {
  const mode = detectRuntimeMode();
  const contextListeners = new Set();
  const navParamsListeners = new Set();

  let currentContext = { ...DEFAULT_MOCK_CONTEXT };
  let currentNavParams = {};

  // 从 URL Query 读取初始上下文与跳转参数（支持刷新保留或直链分享）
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

  if (mode === 'iframe') {
    const onMessage = (event) => {
      // 同域校验（开发/生产同域部署下生效；如需跨域可将白名单传入配置）
      if (event.origin && event.origin !== window.location.origin) {
        return;
      }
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

    // 主动向基座发送就绪握手 & 请求最新上下文（避免基座先发消息时子页面尚未挂载监听）
    window.parent.postMessage({ type: MSG_TYPE.IFRAME_READY, toolId }, window.location.origin);
    window.parent.postMessage({ type: MSG_TYPE.REQUEST_CONTEXT, toolId }, window.location.origin);
  }

  function postToParent(message) {
    window.parent.postMessage(message, window.location.origin);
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
      if (mode === 'iframe') {
        postToParent({
          type: MSG_TYPE.NAVIGATE_TOOL,
          payload: { toolId: targetToolId, params },
        });
      } else {
        alert(`[Standalone 模拟] 联动跳转到工具 "${targetToolId}"，参数：${JSON.stringify(params)}`);
      }
    },
    /** 触发应用中心全局 Toast 通知 */
    notify(level, message) {
      if (mode === 'iframe') {
        postToParent({
          type: MSG_TYPE.GLOBAL_NOTIFY,
          payload: { toolId, level, message },
        });
      } else {
        console.log(`[Standalone Notify][${level}]`, message);
      }
    },
    /** 请求应用中心在顶层弹出全局模态框（解决 iframe 弹窗无法覆盖菜单的问题） */
    openGlobalModal(title, content, meta = {}) {
      if (mode === 'iframe') {
        postToParent({
          type: MSG_TYPE.OPEN_GLOBAL_MODAL,
          payload: { toolId, title, content, meta },
        });
      } else {
        alert(`[Standalone Modal] ${title}\n\n${content}`);
      }
    },
  };
}
