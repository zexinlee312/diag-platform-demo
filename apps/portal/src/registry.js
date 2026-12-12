/**
 * 模拟从后端配置中心获取的“诊断工具注册表”
 * 演示三层分级混合接入架构：
 * 1. monorepo：源码级子包异步懒加载（同技术栈核心高频工具，零独立部署成本）
 * 2. wujie：微前端独立服务（重型/独立发版/异构技术栈自研工具）
 * 3. iframe：零改造独立服务（外部/遗留/强隔离工具）
 */
export const INITIAL_TOOL_REGISTRY = [
  {
    id: 'overview',
    name: '应用中心概览',
    category: '平台基座',
    loadMode: 'builtin',
    description: '架构说明、工具市场与全局诊断入口',
    stack: 'Vue 3 基座内置',
  },
  {
    id: 'tool-health',
    name: '节点健康体检',
    category: 'Monorepo 内置工具',
    loadMode: 'monorepo',
    entry: '@diag/tool-health (workspace)',
    description: 'Monorepo 子包源码直引 + 异步懒加载 + KeepAlive 保活，无需独立端口',
    stack: 'Vue 3 子包 (无独立服务)',
  },
  {
    id: 'tool-log',
    name: '日志检索诊断',
    category: '微前端独立服务',
    loadMode: 'wujie',
    entry: '/micro/tool-log/',
    description: '实时日志过滤与异常 Trace 提取',
    stack: 'Vue 3 (port 5174)',
  },
  {
    id: 'tool-metrics',
    name: '链路与指标诊断',
    category: '微前端独立服务',
    loadMode: 'wujie',
    entry: '/micro/tool-metrics/',
    description: '异构 React 子服务：分布式调用链瀑布流',
    stack: 'React 18 (port 5175)',
  },
  {
    id: 'tool-terminal',
    name: 'Web 诊断终端',
    category: '独立 / 第三方工具',
    loadMode: 'iframe',
    entry: '/embed/tool-terminal/',
    description: '零改造 iframe 嵌套接入，postMessage 双向联动',
    stack: 'Vanilla JS (port 5176)',
  },
];
