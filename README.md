# 统一诊断应用中心架构 Demo (`diag-platform-demo` · `main` 分支)

主应用（`apps/portal`）采用 **Vue 3 + TSX 语法糖 + TypeScript + Element Plus + Material Design 3** 架构规范重构，演示 **数据驱动可折叠菜单 + 三层分级混合接入架构**：

1. **工程结构与组件化规范 (`apps/portal`)**
   * **TSX + TypeScript**：全量使用 `.tsx` / `.ts` 开发（`@vitejs/plugin-vue-jsx` + `tsc -b` 强类型校验）。
   * **样式严格前缀隔离**：所有自定义样式统一采用 `.pfdt-portal-*` 前缀（如 `.pfdt-portal-layout-root`、`.pfdt-portal-sidebar`、`.pfdt-portal-topbar`），杜绝与微前端子应用或第三方组件库样式冲突。
   * **高内聚组件拆分**：
     * `layouts/MainLayout`：主框架布局容器
     * `layouts/components/SideNav`：`BrandHeader` + 递归 `MenuTreeNode` + 收起态悬浮 `FloatingSubMenu`
     * `layouts/components/TopBar`：`ContextFilters` + `ThemeSwitch` + 全局操作与用户菜单
     * `layouts/components/PageBreadcrumb` & `WorkspaceTabs`：动态面包屑与 M3 胶囊页签
     * `pages/overview` & `pages/workspace`：概览仪表盘与三层运行时视图调度 (`ToolViewport`)
     * `components/business`：`ToolDrawer`（右侧抽屉）、`GlobalModal`（全局弹窗）、`MenuConfigDebugger`（配置调试器）
     * `stores/` & `api/` & `models/`：数据驱动菜单 API、状态管理与跨工具通信桥接

2. **三层分级应用运行时**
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
