# 统一诊断应用中心架构 Demo (`diag-platform-demo` · `main` 分支)

采用 **Vue 3 + Element Plus + Material Design 3 (M3)** 规范打造，演示 **数据驱动可折叠菜单 + 三层分级混合接入架构**：

1. **Material 3 + Element Plus 设计系统 (`apps/portal/src/assets/style/`)**
   * 完整对齐 `--md-sys-*` / `--m3-*` Tokens（亮色 `#0b57d0` / 暗色 `#a8c7fa`、Tonal Surface 层级、Shape 圆角规范、Roboto 字体、Motion 缓动）并桥接 Element Plus CSS 变量。
   * **双态侧边栏 (`SideNav`)**：展开态 `240px` Navigation Drawer（圆角胶囊 + 平滑折叠组）与收起态 `80px` M3 Navigation Rail（图标在上、短标签在下 + 右侧悬浮 `FloatingSubMenu`）无缝交叉过渡。
   * **顶栏 (`TopBar`) & 面包屑 (`PageBreadcrumb`)**：集成全局诊断上下文选择、M3 胶囊明暗主题切换开关、用户下拉菜单与基于菜单树自动推导的面包屑。
2. **数据驱动菜单引擎 (`apps/portal/src/menu/`)**
   * 由模拟后端接口 `fetchPortalMenus()` 下发菜单树（`icon`、`title`、`shortTitle`、`action`、`runtime`）。
   * 支持 **4 种交互行为**：`open_tab`、`open_drawer`（Element Plus Drawer）、`external_link`（变量插值外链）、`dispatch_command`（`ElMessageBox` 二次确认指令）。
   * 内置 **菜单配置调试器**，支持在线切换工具接入模式并无刷新热更新菜单。
3. **三层分级应用运行时**
   * **Monorepo 源码包 (`monorepo`)**：`packages/tool-health`（异步懒加载 + `<KeepAlive>` 保活）
   * **Wujie 微前端 (`wujie`)**：`apps/tool-log`（Vue 3 独立服务）+ `apps/tool-metrics`（React 18 异构独立服务）
   * **iframe 零改造接入 (`iframe`)**：`apps/tool-terminal`（原生 JS 独立服务，默认右侧抽屉加载）

> 如需查看**纯 iframe 无微前端**的极简方案，请切换到 `feat/iframe-edition` 分支。

## 快速启动

```bash
pnpm install
pnpm dev
```

启动后访问统一入口 `http://localhost:5173`。
