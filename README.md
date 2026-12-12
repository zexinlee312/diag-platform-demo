# 统一诊断应用中心架构 Demo (`diag-platform-demo` · `main` 分支)

演示 **Vue 3 应用中心基座 + 数据驱动可折叠菜单 + 三层分级混合接入架构**：

1. **数据驱动菜单引擎 (`apps/portal/src/menu/`)**
   * 由模拟后端接口 `fetchPortalMenus()` 下发菜单树（图标、标题、角标、可折叠多级分组、交互行为 `action`、运行时 `runtime`）
   * 支持 **4 种交互行为**：`open_tab`（工作区 Tab）、`open_drawer`（右侧滑出抽屉）、`external_link`（变量插值外链）、`dispatch_command`（二次确认执行基座指令）
   * 内置 **菜单配置调试器（Mock JSON）**，支持在线切换工具接入模式并无刷新热更新菜单
2. **三层分级应用运行时**
   * **Monorepo 源码包 (`monorepo`)**：`packages/tool-health`（异步懒加载 + `<KeepAlive>` 保活，无需独立服务端口）
   * **Wujie 微前端 (`wujie`)**：`apps/tool-log`（Vue 3 独立服务）+ `apps/tool-metrics`（React 18 异构独立服务）
   * **iframe 零改造接入 (`iframe`)**：`apps/tool-terminal`（原生 JS 独立服务，演示在抽屉中运行并支持 `{{node}}` 变量插值）

> 如需查看**纯 iframe 无微前端**的方案，请切换到 `feat/iframe-edition` 分支。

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
    ├── portal/                  # [5173] Vue 3 基座（数据驱动菜单、动作调度、多Tab/抽屉、调试器）
    ├── tool-log/                # [5174] Vue 3 日志诊断服务（Wujie 微前端接入）
    ├── tool-metrics/            # [5175] React 18 链路诊断服务（Wujie 异构微前端接入）
    └── tool-terminal/           # [5176] 原生 JS Web 终端服务（iframe 接入）
```

## 快速启动

```bash
pnpm install
pnpm dev
```

启动后访问统一入口 `http://localhost:5173`。
