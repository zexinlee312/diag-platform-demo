# DiagHub 统一诊断应用中心 — 前端详细设计文档

> **文档版本**：v2.0  
> **适用仓库**：`diag-platform-demo`（`main` 分支，Wujie 微前端版本已归档至 `archive/wujie-microfrontend`）  
> **技术栈**：pnpm Workspace Monorepo · Vue 3.5（TSX） · TypeScript 5.8 · Element Plus 2.9 · Vite 6 · SCSS（Material Design 3）

---

## 1. 文档概述与架构定位

### 1.1 产品定位

**DiagHub** 定位为「统一诊断应用中心 + 多类型诊断工具工作台」，面向约 1000 名研发与运维人员，用于聚合内置诊断模块（节点健康体检）、多个独立部署或第三方 `iframe` 工具（实时事件与抓包诊断台、Web 诊断终端）以及运维快捷指令，提供统一的导航菜单、全局诊断上下文（集群 / 节点 / 时间窗）与跨工具无缝联动体验。

### 1.2 核心架构决策：Monorepo + 双态 iframe 混合接入

当前在 `main` 分支上精简了微前端沙箱层（原 `Wujie` 三层架构已完整备份至 `archive/wujie-microfrontend`），聚焦 **Monorepo 内部子包 + iframe 独立容器** 的双层务实架构，各接入模式由后端菜单数据动态驱动：

| 接入层 | 技术实现 | 适用场景 | 核心收益 |
| :--- | :--- | :--- | :--- |
| **内聚模块层 (`monorepo`)** | pnpm `workspace:*` 源码直引 + `defineAsyncComponent` 懒加载 + `<KeepAlive>` | 强耦合平台上下文、轻量 Vue 3 业务模块（如 `tool-health`） | 零跨域开销、秒级切换、共享 UI 与类型定义 |
| **强隔离独立层 (`iframe`)** | 原生 `<iframe>` + `sandbox` 白名单 + `@diag/sdk`（`postMessage` 中继） | 独立开发/发版服务、异构技术栈、第三方系统与高隔离终端（`tool-inspector`、`tool-terminal`） | 最高安全与样式隔离边界、天然支持多实例跨域/同域互通 |

---

## 2. 工程目录与 Monorepo 工作区架构

### 2.1 工作区划分

前端工程位于 `frontend/` 目录，通过 `pnpm-workspace.yaml` 声明 `apps/*` 与 `packages/*` 两类工作区：

```text
frontend/
├── package.json                  # 根脚本（concurrently 一键拉起 portal / inspector / terminal + typecheck）
├── pnpm-workspace.yaml           # Workspace 定义与 strictDepBuilds / esbuild 配置
├── .npmrc                        # 兼容 pnpm v12 依赖构建策略
├── apps/
│   ├── portal/                   # [5173] 主应用基座（Vue 3 TSX + Element Plus + M3）
│   ├── tool-inspector/           # [5177] 实时事件与抓包诊断台（TypeScript，iframe #1，Tab 接入）
│   └── tool-terminal/            # [5176] Web 诊断终端（TypeScript，iframe #2，抽屉/Tab 接入）
└── packages/
    ├── diag-sdk/                 # @diag/sdk (TypeScript v2) 统一跨应用通信与 PortalHub 中枢
    └── tool-health/              # @diag/tool-health 节点健康体检（Monorepo 内部子包）
```

### 2.2 依赖与构建治理

- **内部协议**：`apps/portal`、`apps/tool-inspector`、`apps/tool-terminal` 与 `packages/tool-health` 均通过 `"@diag/sdk": "workspace:*"` 直接引用 `@diag/sdk` 的 TypeScript 源码与类型导出，开发期零额外打包延迟，同时支持 `pnpm --filter @diag/sdk build` 独立产出生态可用的 `dist/*.js` + `.d.ts`。
- **构建产物隔离**：`apps/*` 各自产出独立的静态资源目录（按 `base` 路径拆分），`packages/tool-health` 随 `apps/portal` 异步分包（Chunk）按需加载。

---

## 3. 主应用分层架构与 Vue 3 TSX 组件设计

主应用 `apps/portal` 采用 **Vue 3 TSX（`@vitejs/plugin-vue-jsx`）+ 模块化分层** 组织代码：

### 3.1 目录分层规范

```text
apps/portal/src/
├── main.tsx                      # 应用入口（注册 Element Plus、zh-cn、Roboto 字体）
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

### 3.2 状态管理设计（`stores/`）

| Store | 管理状态 | 持久化 / 副作用 |
| :--- | :--- | :--- |
| `useAppStore.ts` | `sidebarCollapsed`、`globalContext`（`cluster`, `node`, `timeRange`, `theme`, `operator`） | `localStorage` 持久化主题与侧栏折叠态；同步 `document.documentElement.dataset.theme` 与 `.dark` 类 |
| `usePortalStore.ts` | `menuVersion`、`menuTree`、`menuIndex`、`expandedMap`、`openTabs`、`activeToolId`、`navParamsMap`、`drawerVisible` / `drawerTool`、`globalModal`、`showMenuConfigModal` | 托管 `@diag/sdk` `initPortalHub()` 中继实例、iframe 注册注销、Tab 生命周期事件 (`activated`/`deactivated`/`beforeDestroy`) 与 Host RPC 分发 |

---

## 4. 数据驱动可折叠菜单引擎设计

### 4.1 菜单数据模型（`models/menu.ts`）

```ts
export type MenuNodeType = 'group' | 'item';
export type MenuActionType = 'open_tab' | 'open_drawer' | 'external_link' | 'dispatch_command';
export type MenuRuntimeMode = 'builtin' | 'monorepo' | 'iframe';

export interface MenuNode {
  id: string;
  type: MenuNodeType;
  title: string;
  shortTitle?: string;      // Navigation Rail 收起态 2~4 字短标签
  subtitle?: string;
  icon?: string;            // Element Plus 图标名或远程 SVG URL
  badge?: { text: string; tone?: 'info' | 'warn' };
  order?: number;
  visible?: boolean;
  defaultExpanded?: boolean;
  children?: MenuNode[];
  action?: MenuAction;
  runtime?: MenuRuntime;
}
```

### 4.2 四种交互行为与热更新调试

- 支持 `open_tab`（工作区页签 + `MAX_ALIVE_TABS = 5` LRU 淘汰）、`open_drawer`（右侧滑出抽屉）、`external_link`（`interpolateUrl` 模板插值 + `isSafeHttpUrl` 协议白名单校验）、`dispatch_command`（支持 `confirmText` 二次确认）。
- **菜单配置调试器（`MenuConfigDebugger.tsx`）**：支持在线编辑 JSON 或应用预设（例如将「Web 终端」改为 `open_tab`、将「事件诊断台」切为抽屉模式、动态添加远程 SVG 图标工具），保存后写入 PostgreSQL 并无刷新热更新界面。

---

## 5. TypeScript `@diag/sdk` v2 统一跨应用通信方案

### 5.1 总体架构：Facade + Transport Adapter + PortalHub

为使 **Monorepo 子包、`iframe` 与（兼容预留的）Wujie 微前端** 共享完全一致的开发接口，并支持 **两个 `iframe` 之间安全通信**，`packages/diag-sdk` 采用 **Hub-and-Spoke（主应用中继）** 架构重构为严格 TypeScript 包：

```text
packages/diag-sdk/src/
├── types.ts                      # DiagEnvelope v2 信封、GlobalContext、RPC/PubSub/Lifecycle 接口定义
├── envelope.ts                   # 信封工厂、协议标识 ('diag-bridge' v2.0) 与格式校验
├── transports/
│   ├── base.ts                   # TransportAdapter 统一通道接口
│   ├── monorepo.ts               # 基于内存 Bridge 的零拷贝直连通道
│   ├── iframe.ts                 # 基于 postMessage + Origin 白名单 + source 校验的跨帧通道
│   ├── wujie.ts                  # Wujie 协议兼容适配器（保留接口，无运行时包依赖）
│   └── standalone.ts             # 脱离宿主独立运行时的 Mock 与 Host RPC 仿真通道
├── client.ts                     # createToolClient() 子应用端 Facade（RPC 超时、retain 缓存、dispose 清理）
├── hub.ts                        # initPortalHub() 宿主中继中枢（Origin 校验、离线队列、唤醒、Topic 保留）
└── index.ts                      # 统一导出
```

### 5.2 四大核心通信能力

1. **握手消抖与上下文/联动同步（`BRIDGE_READY` + `CONTEXT_SYNC` + `NAVIGATE_TOOL`）**：
   - 子应用 `createToolClient(toolId)` 在 `queueMicrotask` 中发送 `BRIDGE_READY` 握手，确保同步注册的回调与 RPC 处理器全部就位后再由 `PortalHub` 补发当前上下文、`pendingNavParams` 与队列消息，彻底消除首屏竞态。
2. **跨应用点对点消息与自动唤醒（`sendToTool` / `onToolMessage`）**：
   - 支持 `deliverMode: 'if_alive' | 'queue' | 'wake_up'`。
   - 典型场景：`iframe #1`（`tool-inspector`）向 `iframe #2`（`tool-terminal`）发送 `RUN_DIAG_CMD` 并指定 `wake_up`，若终端抽屉未打开，主应用自动唤醒打开终端并投递执行命令。
3. **跨容器双向 RPC（`requestTool` / `handleToolRequest` & `requestHost`）**：
   - 基于 `correlationId` 匹配异步回包，支持可配置超时（默认 `5000ms`）与异常透传：
   - **子 ↔ 子 RPC**：`tool-inspector` (`iframe #1`) 与 `tool-terminal` (`iframe #2`) 可互相调用 `GET_TERMINAL_STATE` / `GET_INSPECTOR_SUMMARY` 实时获取对方状态（支持 `wake_up` 自动唤起对端后再返回结果）。
   - **子 → 主 Host RPC**：内置 `auth.getAccessToken`、`ui.confirm`（映射主应用 `ElMessageBox.confirm`）与 `context.patch`（子应用反向修改顶栏全局筛选器）。
4. **跨容器 Pub/Sub 广播与黏性保留（`publish` / `subscribe`）**：
   - 支持 `publish(topic, data, { retain: true })`。当 `tool-inspector`、`tool-terminal` 或 `tool-health` 任一端发布 `diag:incident` 告警时，不仅全部在线工具实时收到广播，**后续才被懒加载/新打开的 Monorepo 模块或 iframe 也能在订阅时立即收到最近一次保留告警**。

### 5.3 数据分析场景交接协议（弹窗确认 + 直调后端存证 + Portal 切页）

面向「子应用 A 分析 JSON 文件绘图发现异常 → 弹窗编辑环境与切片上下文 → 唤起子应用 B 渲染分析」的核心场景，平台采用 **子应用直调后端存取上下文 + Portal 只负责菜单切页与 URL 同步** 的轻量混合方案：

- **分级传输策略**：
  - **L1 轻量索引级（无复杂筛选与结论，载荷 < 1.5KB）**：仅传递 `fileId` / 行号区间等参数，直接走前端 `navigateToTool` 唤起目标工具。
  - **L2 复杂分析现场级（弹窗配置环境参数、阈值、筛选条件与样本切片）**：A 直接调用 `POST /api/workspace/handoffs` 将完整上下文写入 PostgreSQL 换取短句柄 `handoffId`，随后通知主应用 `navigateToTool(targetToolId, { handoffId })` 切页并同步 `?activeTool=...&handoffId=...`；B 通过 `handoffId` 直接调用 `GET /api/workspace/handoffs/{handoffId}` 还原并呈现在页面上、依据环境阈值绘制分布图表。*(若未来存在无法直连后端的跨域第三方 iframe，也可无缝回退走 `client.handoffToTool` / `resolveHandoff` 由 PortalHost 代发。)*
  - **L3 原始大文件（MB ~ GB 级）**：严禁流经前端 `postMessage`，文件统一落在对象存储/后端，跨应用只传 `fileId` 句柄。

- **标准化诊断分析上下文五要素（`DiagHandoffContext`）**：

| 维度 | 字段 | 说明 |
| :--- | :--- | :--- |
| **① 数据定位引用 (`target`)** | `fileId`, `fileName`, `format`, `sizeBytes`, `storageUri`, `checksum` | 明确目标数据文件身份与存储位置（绝不内联文件本体） |
| **② 切片与定位锚点 (`focus`)** | `rowRange`, `timeRange`, `columns`, `traceId`, `highlightKeys` | 指示 B 打开后第一时间聚焦的行/列/时间段/关键字 |
| **③ 筛选与视图条件 (`filters`)** | `cluster`, `node`, `baselineThreshold`, 结构化过滤条件 | 让 B 继承 A 已经圈选好的过滤视角 |
| **④ 前置诊断结论 (`findings`)** | `anomalyType`, `severity`, `summary`, `suspectSamples`（≤500 条样本） | 展示 A 的初步结论与切片样本，避免 B 盲扫全量文件 |
| **⑤ 环境与溯源 (`globalContext` / `extra.environment`)** | `cluster`, `node`, `envTag`, `samplingRateHz`, `baselineThreshold`, `unit` | B 渲染图表所依赖的采样率、告警基线、单位等环境信息 |

- **端到端交互时序**：

```mermaid
sequenceDiagram
    autonumber
    participant A as JSON 分析台 A
    participant API as 后端 Workspace
    participant Portal as 主应用 Portal
    participant B as JSON 分析台 B

    A->>A: 弹窗编辑环境信息/阈值/切片上下文
    A->>API: POST /api/workspace/handoffs (直调保存)
    API-->>A: 返回上下文句柄 handoffId
    A->>Portal: navigateToTool("tool-terminal", { handoffId })
    Portal->>B: 打开页签并写入 URL (?activeTool & handoffId)
    B->>API: GET /api/workspace/handoffs/{handoffId} (直调拉取)
    API-->>B: 返回完整上下文 (环境信息 + JSON 样本)
    B->>B: 页面呈现环境上下文并按阈值绘制柱状分布图
```

---

## 6. Material Design 3 视觉系统与样式工程规范

- **双层 Token 架构**（`assets/style/tokens.scss`）：定义 `--md-sys-color-*` / `--md-sys-shape-corner-*` 并桥接 Element Plus 变量，包含完整亮/暗色对比度 Token（如 `--md-sys-color-on-error-container`）。
- **`.pfdt-portal-*` 命名空间**：主应用所有自定义样式统一强制以 `.pfdt-portal-` 为前缀，配合同名 `.scss` 文件实现组件级隔离。

---

## 7. 前后端联调、容错与部署策略

- **开发环境代理**（`apps/portal/vite.config.ts`）：`5173` 统一反代 `/embed/tool-inspector` → `5177`、`/embed/tool-terminal` → `5176`、`/api` → `8000`（FastAPI），全链路同域免跨域。
- **离线容错**：后端不可达时，[api/menu.ts](file:///home/antigravity/diag-platform-demo/frontend/apps/portal/src/api/menu.ts) 自动回退内存兜底菜单保证纯前端可用；生产环境通过 [nginx.conf.example](file:///home/antigravity/diag-platform-demo/nginx.conf.example) 统一单域名聚合。
