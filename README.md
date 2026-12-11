# 统一诊断应用中心架构 Demo（纯 iframe 分支：`feat/iframe-edition`）

演示 **Vue 3 应用中心基座 + 纯原生 iframe 接入 + 同域网关 + `postMessage` 统一 SDK + 主子 URL 同步** 的零侵入方案。

> 对比 `main` 分支（`Wujie 微前端 + iframe 混合`），本分支完全移除了微前端依赖，所有子服务（Vue 3、React 18、原生 JS）均无需任何生命周期钩子改造，天然具备浏览器沙箱隔离。

## 解决的 iframe 经典痛点

1. **刷新浏览器丢状态 / 无法分享链接**：切换工具与联动参数实时同步至浏览器 URL（如 `?tool=tool-metrics&traceId=tr-98f2a1`），刷新页面自动恢复。
2. **子页面弹窗被限制在 iframe 内部**：通过 [`createToolClient`](packages/diag-sdk/index.js) 调用 `openGlobalModal()`，借助 `postMessage` 由应用中心基座在顶层弹出全局模态框。
3. **切换白屏 vs 多开内存泄漏**：`v-show` 保活多 Tab，同时支持单 Tab `↻` 重载、`×` 主动销毁及 `MAX_ALIVE_TABS` LRU 内存回收。
4. **跨域 Cookie 与首屏消息竞态**：同域挂载在 `/tools/*`，且子服务加载完成后主动发送 `IFRAME_READY` 握手包同步上下文。

## 目录结构

```text
diag-platform-demo/
├── package.json                 # 一键并发启动 4 个独立前端服务
├── pnpm-workspace.yaml
├── nginx.conf.example           # 生产环境同域代理与 SAMEORIGIN 安全头配置
├── packages/
│   └── diag-sdk/                # 纯 iframe postMessage 通信与独立调试 SDK
└── apps/
    ├── portal/                  # [5173] Vue 3 应用中心基座（菜单、URL同步、多Tab保活、全局弹窗）
    ├── tool-log/                # [5174] 标准 Vue 3 服务（零改造 iframe 接入）
    ├── tool-metrics/            # [5175] 标准 React 18 服务（零改造 iframe 接入）
    └── tool-terminal/           # [5176] 原生 JS 服务（零改造 iframe 接入）
```

## 快速启动

```bash
pnpm install
pnpm dev
```

启动后访问 `http://localhost:5173` 体验，任意子服务也可单独访问（如 `http://localhost:5174/tools/tool-log/`）独立调试。
