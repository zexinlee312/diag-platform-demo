# 统一诊断应用中心架构 Demo (`diag-platform-demo` · `main` 分支)

演示 **Vue 3 应用中心基座 + 三层分级混合接入架构**：
1. **Monorepo 源码包直引 (`monorepo`)**：`packages/tool-health`（节点健康体检，Vue 3 子包，异步懒加载 + `<KeepAlive>` 保活，无需独立服务端口）
2. **Wujie 微前端 (`wujie`)**：`apps/tool-log`（Vue 3 独立服务）+ `apps/tool-metrics`（React 18 异构独立服务）
3. **iframe 零改造接入 (`iframe`)**：`apps/tool-terminal`（原生 JS 独立服务，`postMessage` 双向通信 + 顶层弹窗突破）

> 如需查看**纯 iframe 无微前端**的完整方案，请切换到 `feat/iframe-edition` 分支。

## 目录结构

```text
diag-platform-demo/
├── package.json                 # 一键并发启动 4 个独立前端服务
├── pnpm-workspace.yaml
├── nginx.conf.example           # 生产环境同域网关代理配置示例
├── packages/
│   ├── diag-sdk/                # 统一接入 SDK（兼容 Monorepo / Wujie / iframe / 独立开发）
│   └── tool-health/             # [Monorepo 子包] 节点健康体检（异步懒加载 + KeepAlive）
└── apps/
    ├── portal/                  # [5173] Vue 3 统一应用中心基座（菜单、全局上下文、Tab 保活）
    ├── tool-log/                # [5174] Vue 3 日志诊断服务（Wujie 微前端接入）
    ├── tool-metrics/            # [5175] React 18 链路诊断服务（Wujie 异构微前端接入）
    └── tool-terminal/           # [5176] 原生 JS Web 终端服务（iframe 接入）
```

## 快速启动

```bash
pnpm install
pnpm dev
```

启动后访问统一入口 `http://localhost:5173`，各独立子服务也可以脱离基座单独访问（如 `http://localhost:5174/micro/tool-log/`）进行独立调试。
