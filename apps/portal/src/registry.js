/**
 * 模拟从后端配置中心获取的“诊断工具注册表”
 * 新增工具只需在后台配置一条元数据，无需修改应用中心基座代码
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
    id: 'tool-log',
    name: '日志检索诊断',
    category: '自研核心工具',
    loadMode: 'wujie',
    entry: '/micro/tool-log/',
    description: '实时日志过滤与异常 Trace 提取',
    stack: 'Vue 3 (port 5174)',
  },
  {
    id: 'tool-metrics',
    name: '链路与指标诊断',
    category: '自研核心工具',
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
