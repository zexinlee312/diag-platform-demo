# 统一诊断应用中心架构 Demo (`diag-platform-demo`)

演示 **Vue 3 应用中心基座 + Wujie 微前端（Vue 3 + React 18 异构子服务）+ iframe（零改造独立服务）+ 统一通信 SDK** 的混合接入方案。

## 目录结构

```text
diag-platform-demo/
├── package.json                 # 一键并发启动 4 个独立前端服务
├── pnpm-workspace.yaml
├── nginx.conf.example           # 生产环境同域网关代理配置示例
├── packages/
│   └── diag-sdk/                # 统一接入 SDK（兼容 Wujie / iframe / 独立开发三种模式）
└── apps/
    ├── portal/                  # [5173] Vue 3 统一应用中心基座（菜单、全局上下文、LRU Tab 保活）
    ├── tool-log/                # [5174] Vue 3 日志诊断服务（微前端接入）
    ├── tool-metrics/            # [5175] React 18 链路诊断服务（微前端异构接入）
    └── tool-terminal/           # [5176] 原生 JS Web 终端服务（iframe 接入）
```

## 快速启动

```bash
pnpm install
pnpm dev
```

启动后访问统一入口 `http://localhost:5173`，各子服务也可以脱离基座单独访问（如 `http://localhost:5174/micro/tool-log/`）进行独立调试。
