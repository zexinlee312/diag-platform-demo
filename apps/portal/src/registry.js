/**
 * 纯 iframe 方案的诊断工具注册表
 * 所有独立服务均零改造通过 iframe 挂载，由基座统一管控菜单、权限、上下文与路由同步
 */
export const INITIAL_TOOL_REGISTRY = [
  {
    id: 'overview',
    name: '应用中心概览',
    category: '平台基座',
    loadMode: 'builtin',
    description: '纯 iframe 架构说明、核心痛点解决方案与工具入口',
    stack: 'Vue 3 基座内置',
  },
  {
    id: 'tool-log',
    name: '日志检索诊断',
    category: '自研诊断工具',
    loadMode: 'iframe',
    entry: '/tools/tool-log/',
    description: '零改造独立 Vue 3 服务，支持多 Tab 保活与顶层弹窗导出',
    stack: 'Vue 3 (port 5174)',
  },
  {
    id: 'tool-metrics',
    name: '链路与指标诊断',
    category: '自研诊断工具',
    loadMode: 'iframe',
    entry: '/tools/tool-metrics/',
    description: '独立 React 18 服务，浏览器天然沙箱隔离，接收跨工具 Trace 联动',
    stack: 'React 18 (port 5175)',
  },
  {
    id: 'tool-terminal',
    name: 'Web 诊断终端',
    category: '独立 / 第三方工具',
    loadMode: 'iframe',
    entry: '/tools/tool-terminal/',
    description: '原生 JS 服务，演示 postMessage 双向控制与全局弹窗遮罩突破',
    stack: 'Vanilla JS (port 5176)',
  },
];
