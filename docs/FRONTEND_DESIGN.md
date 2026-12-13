# DiagHub 统一诊断应用中心 — 前端详细设计文档

> **文档版本**：v1.0  
> **适用仓库**：`diag-platform-demo`（`main` 分支）  
> **技术栈**：pnpm Workspace Monorepo · Vue 3.5（TSX） · TypeScript 5.8 · Element Plus 2.9 · Wujie（`wujie-vue3`） · Vite 6 · SCSS（Material Design 3）

---

## 1. 文档概述与架构定位

### 1.1 产品定位

**DiagHub** 定位为「统一诊断应用中心 + 多类型诊断工具工作台」，面向约 1000 名研发与运维人员，用于聚合自研诊断工具（节点健康体检、日志检索、链路与指标）、原生 Web 终端、第三方排障系统及运维快捷指令，提供统一的导航菜单、全局诊断上下文（集群 / 节点 / 时间窗）与无缝工具切换体验。

### 1.2 核心架构决策：三层混合接入

单一微前端或单一 `iframe` 均无法同时兼顾开发效率、跨框架兼容性与强隔离安全性。因此前端采用 **Monorepo 直引 + Wujie 微前端 + iframe 嵌套** 的三层混合接入模型，各接入模式由后端下发的菜单配置动态驱动：

| 接入层 | 技术实现 | 适用场景 | 核心收益 |
| :--- | :--- | :--- | :--- |
| **内聚模块层 (`monorepo`)** | pnpm `workspace:*` 源码直引 + `defineAsyncComponent` 懒加载 + `<KeepAlive>` | 强耦合平台上下文、轻量 Vue 3 业务模块（如 `tool-health`） | 零跨域开销、秒级切换、共享 UI 与类型定义 |
| **微前端层 (`wujie`)** | `wujie-vue3`（Proxy 沙箱 + Shadow DOM 样式隔离 + 预加载 / 保活） | 独立开发/部署、跨框架的自研工具（如 Vue 3 `tool-log`、React 18 `tool-metrics`） | 技术栈无关、CSS 完全隔离、子应用可独立发版 |
| **强隔离层 (`iframe`)** | 原生 `<iframe>` + `sandbox` 白名单 + `postMessage` 桥接 | 第三方外链系统、Web 诊断终端（`tool-terminal`）、临时兜底降级 | 最高安全边界、无需子应用改造即可即插即用 |

---

## 2. 工程目录与 Monorepo 工作区架构

### 2.1 工作区划分

前端工程位于 `frontend/` 目录，通过 `pnpm-workspace.yaml` 声明 `apps/*` 与 `packages/*` 两类工作区：

```text
frontend/
├── package.json                  # 根脚本（concurrently 一键并发拉起 4 个应用）
├── pnpm-workspace.yaml           # Workspace 定义与 esbuild 显式构建白名单
├── .npmrc                        # strict-dep-builds=false 兼容 pnpm v10+/v12
├── apps/
│   ├── portal/                   # [5173] 主应用基座（Vue 3 TSX + Element Plus + M3）
│   ├── tool-log/                 # [5174] 日志检索诊断（Vue 3，Wujie 接入，base: /micro/tool-log/）
│   ├── tool-metrics/             # [5175] 链路指标诊断（React 18，Wujie 接入，base: /micro/tool-metrics/）
│   └── tool-terminal/            # [5176] Web 诊断终端（原生 JS，iframe 接入，base: /embed/tool-terminal/）
└── packages/
    ├── diag-sdk/                 # @diag/sdk 统一运行期通信与模式探测 SDK
    └── tool-health/              # @diag/tool-health 节点健康体检（Monorepo 内部子包）
```

### 2.2 依赖与构建治理

- **内部协议**：主应用 `apps/portal/package.json` 通过 `"@diag/sdk": "workspace:*"` 与 `"@diag/tool-health": "workspace:*"` 引用内部包，本地开发实时热更新，无需提前发包。
- **构建产物隔离**：`apps/*` 各自产出独立的静态资源目录（按 `base` 路径拆分），`packages/tool-health` 随 `apps/portal` 异步分包（Chunk）按需加载。

---

## 3. 主应用分层架构与 Vue 3 TSX 组件设计

主应用 `apps/portal` 采用 **Vue 3 TSX（`@vitejs/plugin-vue-jsx`）+ 模块化分层** 组织代码，避免单一 `.vue` 文件膨胀。

### 3.1 目录分层规范

```text
apps/portal/src/
├── main.tsx                      # 应用入口（注册 Element Plus、zh-cn、Roboto 字体、WujieVue）
├── App.tsx                       # 顶层装配（MainLayout + 全局 Drawer / Modal / MenuDebugger）
├── api/                          # HTTP 请求与菜单归一化/安全工具函数（menu.ts）
├── models/                       # TypeScript 核心类型契约（menu.ts、portal.ts）
├── stores/                       # 轻量响应式状态模块（useAppStore.ts、usePortalStore.ts）
├── config/                       # 静态注册表（monorepoRegistry.ts）
├── assets/style/                 # Material 3 Tokens、SCSS 变量与全局覆盖样式
├── layouts/                      # 主布局壳与框架级组件（MainLayout、SideNav、TopBar、WorkspaceTabs、PageBreadcrumb）
├── pages/                        # 工作区主视图与内建页面（ToolViewport、OverviewPage）
└── components/
    ├── pure/                     # 无状态纯 UI 组件（MenuIcon、ModeBadge）
    └── business/                 # 业务浮层组件（ToolDrawer、GlobalModal、MenuConfigDebugger）
```

### 3.2 布局组件树与职责拆解

```mermaid
flowchart TD
    App["App.tsx"] --> ML["MainLayout (.pfdt-portal-layout-root)"]
    App --> TD["ToolDrawer (右侧抽屉式工具容器)"]
    App --> GM["GlobalModal (子应用跨屏弹窗)"]
    App --> MCD["MenuConfigDebugger (菜单 JSON 在线调试器)"]

    ML --> SN["SideNav (侧栏抽屉/Rail 导航)"]
    ML --> WC["WorkspaceColumn"]

    SN --> BH["BrandHeader"]
    SN --> MTN["MenuTreeNode (递归嵌套树)"]
    SN --> FSM["FloatingSubMenu (收起态悬停浮层)"]

    WC --> TB["TopBar (顶栏)"]
    WC --> MC["MainCanvas"]

    TB --> CF["ContextFilters (集群/节点/时间窗)"]
    TB --> TS["ThemeSwitch (Light/Dark 切换)"]

    MC --> PB["PageBreadcrumb (动态面包屑)"]
    MC --> WT["WorkspaceTabs (多标签栏)"]
    MC --> TV["ToolViewport (多模运行时视口)"]
```

- **`SideNav`（双态导航引擎）**：
  - **展开态（`240px`，Navigation Drawer）**：展示完整的系统标识、多级分组折叠树、徽章（`NEW` / `抽屉`）与底部「菜单配置管理」入口。
  - **收起态（`80px`，M3 Navigation Rail）**：仅渲染图标胶囊 + `shortTitle` 短标签；遇到 `group` 节点时，通过 `hover` / `click` 弹出 `FloatingSubMenu` 悬浮二级菜单，并支持点击外部或按 `Escape` 键自动关闭。
- **`TopBar` & `ContextFilters`**：启动时调用 `GET /api/portal/context/options` 加载集群、节点与时间窗字典（接口不可用时自动回退内置默认选项），维护全局筛选上下文与明暗主题切换。
- **`PageBreadcrumb` & `WorkspaceTabs`**：面包屑由当前激活 `toolId` 从后端菜单树实时反向推导；多标签栏支持切换与关闭（关闭 Wujie 标签时调用 `destroyApp(id)` 释放沙箱资源）。

### 3.3 状态管理设计（`stores/`）

主应用不引入额外重型状态库，直接使用 Vue 3 原生响应式 API 拆分为两个职责正交的 Store：

| Store | 管理状态 | 持久化 / 副作用 |
| :--- | :--- | :--- |
| `useAppStore.ts` | `sidebarCollapsed`、`globalContext`（`cluster`, `node`, `timeRange`, `theme`, `operator`） | `localStorage` 持久化主题与侧栏折叠态；同步 `document.documentElement.dataset.theme` 与 `.dark` 类 |
| `usePortalStore.ts` | `menuVersion`、`menuTree`、`menuIndex`（`Map<string, MenuNode>`）、`expandedMap`、`openTabs`、`activeToolId`、`navParamsMap`、`drawerVisible` / `drawerTool`、`globalModal`、`showMenuConfigModal` | 初始化 `diag-sdk` Monorepo Bridge、绑定 `Wujie` / `postMessage` 全局事件总线、监听 `globalContext` 深度变更并全渠道广播 |

---

## 4. 数据驱动可折叠菜单引擎设计

### 4.1 菜单数据模型（`models/menu.ts`）

菜单树由后端接口下发，前端通过严格的类型契约驱动 UI 渲染、路由行为与容器选型：

```ts
export type MenuNodeType = 'group' | 'item';
export type MenuActionType = 'open_tab' | 'open_drawer' | 'external_link' | 'dispatch_command';
export type MenuRuntimeMode = 'builtin' | 'monorepo' | 'wujie' | 'iframe';

export interface MenuNode {
  id: string;
  type: MenuNodeType;
  title: string;
  shortTitle?: string;      // Navigation Rail 收起态 2~4 字短标签
  subtitle?: string;
  icon?: string;            // 支持 Element Plus 映射图标名或 http(s):// / / 远程 SVG URL
  badge?: { text: string; tone?: 'info' | 'warn' };
  order?: number;
  visible?: boolean;
  defaultExpanded?: boolean;
  children?: MenuNode[];
  action?: MenuAction;
  runtime?: MenuRuntime;
}
```

### 4.2 四种交互行为分发机制（`dispatchMenuAction`）

```mermaid
flowchart LR
    Click["点击菜单项 MenuNode"] --> Merge["合并参数: defaultParams + overrideParams"]
    Merge --> Switch{"action.type"}
    Switch -->|"open_tab"| Tab["openInTab() · 检查 LRU 上限(5) · 激活工作区 Tab"]
    Switch -->|"open_drawer"| Drawer["设置 drawerTool & drawerVisible=true · 右侧滑出 ElDrawer"]
    Switch -->|"external_link"| Ext["interpolateUrl() 替换 {{cluster}}/{{node}} · isSafeHttpUrl 校验 · window.open"]
    Switch -->|"dispatch_command"| Cmd["如有 confirmText 先弹 ElMessageBox · 执行指令并弹 GlobalModal/提示"]
```

- **模板变量插值（`interpolateUrl`）**：支持在 `runtime.entry` 与 `action.url` 中嵌入 `{{cluster}}`、`{{node}}`、`{{timeRange}}`，经 `encodeURIComponent` 编码后动态注入当前全局上下文。
- **外链协议白名单（`isSafeHttpUrl`）**：仅放行 `/` 相对路径以及 `http:` / `https:` 协议，拦截 `javascript:` 等危险协议。
- **配置热更新与在线调试（`MenuConfigDebugger.tsx`）**：管理员可在浏览器内直接编辑菜单 JSON 或应用内置预设（切换打开方式、降级 Wujie 为 iframe、追加远程 SVG 图标工具），提交后调用 `PUT /api/portal/menus/tree` 持久化并无刷新更新左侧菜单与面包屑。

---

## 5. 三层应用接入容器与 `@diag/sdk` 通信协议

### 5.1 多模运行时渲染调度（`ToolViewport.tsx` & `ToolDrawer.tsx`）

`ToolViewport` 遍历 `openTabs`，按 `tab.runtime.mode` 分发挂载策略：

1. **`builtin`**：渲染基座内置页面（如 `OverviewPage`），通过 `v-show` 控制显隐。
2. **`wujie`**：渲染 `<WujieVue name={tab.id} url={...} sync={syncRoute} alive={keepAlive !== false} props={{ context, navParams }} />`，支持按配置预加载与状态保活。
3. **`iframe`**：渲染 `<iframe src={resolveIframeUrl(...)} sandbox={runtime.sandbox} />`，并在 `onLoad` 时立即执行一次 `postMessage` 上下文同步，消除首屏竞态。
4. **`monorepo`**：从 `config/monorepoRegistry.ts` 的 `MONOREPO_COMPONENT_MAP` 查找异步组件（`defineAsyncComponent(() => import('@diag/tool-health'))`），包裹在 `<KeepAlive include={aliveMonorepoNames.value}>` 中实现组件级保活；若后端下发的 `componentKey` 未在基座注册，自动展示降级引导卡片，提示可通过修改后端配置切换为 `iframe` 兜底。

### 5.2 Tab 保活与内存治理

- `usePortalStore` 定义硬上限 **`MAX_ALIVE_TABS = 5`**。
- 打开新 Tab 达到上限时，自动按 FIFO 驱逐一个非 `overview` 且非当前激活的 Tab，并触发清理（对 `wujie` 模式显式调用 `destroyApp(id)`，对 `iframe` 模式清理 DOM 引用），避免多工具长期驻留导致浏览器内存膨胀。

### 5.3 `@diag/sdk` 统一通信契约（`packages/diag-sdk/index.js`）

子工具只需调用 `const client = createToolClient(toolId)`，即可零感知底层载体差异。SDK 按优先级探测运行环境并自适应通信通道：

```text
window.__POWERED_BY_WUJIE__  ──▶ wujie 模式（通过 window.$wujie.props / bus.$on / bus.$emit）
window.parent !== window     ──▶ iframe 模式（通过 window.postMessage + 加载后主动发送 REQUEST_CONTEXT）
window.__DIAG_MONOREPO_BRIDGE__ ▶ monorepo 模式（通过主应用 initMonorepoBridge 注入的内存回调桥）
否则                          ──▶ standalone 独立开发模式（注入 DEFAULT_MOCK_CONTEXT，console/alert 模拟）
```

**统一暴露能力清单**：
- `client.getContext()` / `client.onContextChange(cb)`：读取与实时订阅基座全局上下文（集群、节点、时间窗、主题、操作人）。
- `client.getNavParams()` / `client.onNavParams(cb)`：获取菜单默认参数或跨工具联动参数（兼容 URL Query 初始化读取）。
- `client.navigateToTool(targetToolId, params)`：从当前工具联动跳转至另一工具并传参（如从「链路诊断」一键携带 `traceId` 跳转「日志检索」）。
- `client.notify(level, message)`：触发主应用顶层 `ElMessage` 全局提示。
- `client.openGlobalModal(title, content, meta)`：突破 iframe / Shadow DOM 裁剪限制，由主应用 `GlobalModal` 在视口顶层统一弹出详情框。

---

## 6. Material Design 3 视觉系统与样式工程规范

### 6.1 设计 Token 与主题桥接

- **双层 Token 架构**（`assets/style/tokens.scss`）：
  - 定义完整的 M3 标准色板与圆角 Token（`--md-sys-color-*`、`--md-sys-shape-corner-*`）及亮/暗双主题映射（`[data-theme='light']` / `[data-theme='dark']`）。
  - 将 M3 Token 直接桥接至 Element Plus CSS 变量（`--el-color-primary`、`--el-bg-color`、`--el-fill-color-*`、`--el-text-color-*`、`--el-border-color*`），确保 Element Plus 组件与自定义 TSX 组件视觉完全一致。
- **SCSS 公共抽象**（`assets/style/variables.scss`）：通过 `vite.config.ts` 的 `css.preprocessorOptions.scss.additionalData` 自动注入所有 SCSS 文件，提供间距（4px/8dp 栅格）、圆角、Roboto 字体阶梯 Mixin、M3 动效曲线（`$motion-easing-standard: cubic-bezier(0.2, 0, 0, 1)`）及布局尺寸常量（`$sidebar-width: 240px`、`$sidebar-collapsed-width: 80px`、`$topbar-height: 60px`）。

### 6.2 `.pfdt-portal-*` 样式命名空间约束

- 为彻底避免主应用样式污染微前端容器或与子模块冲突，主应用所有自定义 CSS 类名统一强制以 **`.pfdt-portal-`** 为前缀（如 `.pfdt-portal-layout-root`、`.pfdt-portal-sidebar`、`.pfdt-portal-rail-item`、`.pfdt-portal-dialog`）。
- 每个 TSX 组件配套同名 `.scss` 样式文件，实现组件级内聚维护。

---

## 7. 前后端联调、容错与部署策略

### 7.1 同域代理与离线兜底

- **开发环境代理**（`apps/portal/vite.config.ts`）：主应用监听 `5173`，将 `/micro/tool-log` → `5174`、`/micro/tool-metrics` → `5175`、`/embed/tool-terminal` → `5176`、`/api` → `8000`（FastAPI），实现全链路同域免跨域联调。
- **离线容错降级**（`api/menu.ts`）：当 `GET /api/portal/menus`、`PUT /api/portal/menus/tree` 或 `POST /api/portal/menus/reset` 因后端未启动而失败时，自动捕获异常并回退到 `DEFAULT_MOCK_MENU_PAYLOAD` / 内存副本，保证纯前端演示可独立运行。

### 7.2 生产网关部署要点

参考仓库根目录 [nginx.conf.example](file:///home/antigravity/diag-platform-demo/nginx.conf.example)：
1. 通过 Nginx 单一域名（如 `diag.example.com`）聚合 `/`（portal）、`/micro/*`（wujie 子应用）、`/embed/*`（iframe 工具）与 `/api/`（后端接口），消除生产环境第三方 Cookie / 跨域限制。
2. 各子应用独立构建部署，与基座彻底解耦发版；建议在 Nginx 对 `index.html` 配置 `Cache-Control: no-cache`，静态资源启用内容哈希长期缓存。
