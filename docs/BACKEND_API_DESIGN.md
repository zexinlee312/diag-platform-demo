# DiagHub 统一诊断应用中心 — 后端接口设计文档

> **文档版本**：v1.0  
> **适用仓库**：`diag-platform-demo`（`main` 分支）  
> **接口服务**：FastAPI `0.2.0` · OpenAPI 文档默认路径：`/api/docs`（JSON：`/api/openapi.json`） · 默认端口：`8000`

---

## 1. 全局通信与接口规范

### 1.1 协议与 Base URL

- **协议**：HTTP / JSON（UTF-8）
- **开发直连**：`http://127.0.0.1:8000`
- **前端联调 / 生产同域网关转发**：`/api/*`（由 Vite Dev Proxy 或 Nginx 反向代理至后端 `8000` 端口）

### 1.2 请求上下文与鉴权 Header

当前版本由网关或上游统一认证层透传用户上下文（定义于 [auth.py](file:///home/antigravity/diag-platform-demo/backend/app/core/auth.py) 与 [telemetry.py](file:///home/antigravity/diag-platform-demo/backend/app/core/telemetry.py)）：

| Header 名称 | 必填 | 默认降级值（本地调试） | 说明 |
| :--- | :--- | :--- | :--- |
| `X-Request-ID` | 否 | 自动生成 `req-<12位hex>` | 全链路追踪 ID；中间件会读取并原样写回响应 Header 与响应体 `requestId` |
| `X-User-Id` | 否 | `u-admin-001` | 当前操作人唯一 ID |
| `X-Username` | 否 | `platform-admin` | 当前操作人用户名 |
| `X-User-Roles` | 否 | `admin` | 逗号分隔的角色列表（如 `sre,viewer`），用于菜单 `requiredRoles` 权限过滤；`admin` 拥有全部节点可见权 |

### 1.3 统一响应信封（`ApiResult<T>`）

所有接口均返回统一的 JSON 包装结构（定义于 [schemas.py](file:///home/antigravity/diag-platform-demo/backend/app/core/schemas.py)）：

```json
{
  "code": 0,
  "message": "ok",
  "data": {},
  "requestId": "req-3f9a12bc8e01"
}
```

| 字段 | 类型 | 说明 |
| :--- | :--- | :--- |
| `code` | `integer` | 业务状态码：`0` 表示成功；非 `0` 表示业务异常或系统校验错误 |
| `message` | `string` | 人类可读提示信息，成功默认 `"ok"` |
| `data` | `T \| null` | 具体业务响应载荷；异常时通常为 `null`（422 参数校验异常返回错误明细数组） |
| `requestId` | `string \| null` | 本次请求的链路追踪 ID |

> 预留分页契约 `PageResult<T>` 字段定义：`{ "list": T[], "total": int, "current": int, "pageSize": int }`。

### 1.4 分段错误码体系（[exceptions.py](file:///home/antigravity/diag-platform-demo/backend/app/core/exceptions.py)）

| 错误码区间 | 归属模块 | 已知定义示例 | HTTP 状态码 |
| :--- | :--- | :--- | :--- |
| `0` | 全局成功 | `0` (`ok`) | `200` |
| `10xxx` | Core 通用层 | `10422`（请求参数校验失败）、`10404`（路由不存在等 `10000 + status_code`） | `422` / `4xx` / `5xx` |
| `20xxx` | Portal 模块 | `20001`（菜单配置存在重复 ID）、`20404`（目标菜单节点不存在） | `400` / `404` |
| `30xxx` | Workspace 模块 | `30404`（分析交接上下文不存在）、`30410`（分析交接上下文已过期） | `404` / `410` |
| `40xxx` | Knowledge 模块 | 预留分段 | — |

---

## 2. 接口总览清单

| 所属模块 | Method | Path | 接口说明 | 认证/角色依赖 | 状态 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| System | `GET` | `/api/health` | 服务与 PostgreSQL 连通性探针 | 无 | 已实现 |
| Portal | `GET` | `/api/portal/menus` | 获取当前用户可见的数据驱动菜单树 | `CurrentUser` | 已实现 |
| Portal | `PUT` | `/api/portal/menus/tree` | 整树覆盖保存菜单配置并递增版本号 | `CurrentUser` | 已实现 |
| Portal | `POST` | `/api/portal/menus/reset` | 重置菜单为默认种子数据 | `CurrentUser` | 已实现 |
| Portal | `DELETE` | `/api/portal/menus/{menu_id}` | 级联删除指定菜单节点及其后代 | `CurrentUser` | 已实现 |
| Portal | `GET` | `/api/portal/context/options` | 获取顶栏全局诊断上下文字典 | 无 | 已实现 |
| Workspace | `GET` | `/api/workspace/hello` | Workspace 模块连通性与用户透传测试 | `CurrentUser` | 已实现 |
| Workspace | `POST` | `/api/workspace/handoffs` | 创建跨工具分析上下文存证并返回 `handoffId` | `CurrentUser` | 已实现 |
| Workspace | `GET` | `/api/workspace/handoffs` | 查询近期未过期的交接记录列表 | `CurrentUser` | 已实现 |
| Workspace | `GET` | `/api/workspace/handoffs/{handoff_id}` | 根据 `handoffId` 拉取完整分析上下文 | `CurrentUser` | 已实现 |
| Knowledge | `GET` | `/api/knowledge/hello` | Knowledge 模块连通性与用户透传测试 | `CurrentUser` | 骨架接口 |

---

## 3. System 系统模块接口

### 3.1 健康检查与数据库探活

- **接口路径**：`GET /api/health`
- **功能描述**：校验 FastAPI 应用存活，并执行 `SELECT 1` 验证 PostgreSQL 16 连接池可用性，同时返回模块化单体当前激活的子模块清单。
- **请求参数**：无
- **响应示例（200 OK）**：
  ```json
  {
    "code": 0,
    "message": "ok",
    "data": {
      "app": "diaghub-backend",
      "architecture": "modular-monolith",
      "modules": ["portal", "workspace", "knowledge"],
      "database": "connected"
    },
    "requestId": "req-7c21ab90d112"
  }
  ```

---

## 4. Portal 门户与菜单引擎模块接口

路由前缀：`/api/portal`（[router.py](file:///home/antigravity/diag-platform-demo/backend/app/modules/portal/router.py)）

### 4.1 数据结构 Schema（[schemas.py](file:///home/antigravity/diag-platform-demo/backend/app/modules/portal/schemas.py)）

#### `MenuNodeSchema`

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `string` | 是 | — | 长度 `1~64`，整棵菜单树内必须唯一 |
| `type` | `"group" \| "item"` | 否 | `"item"` | 分组目录或具体可触发菜单项 |
| `title` | `string` | 是 | — | 长度 `1~128`，展示名称 |
| `shortTitle` | `string \| null` | 否 | `null` | 长度 `<=32`，侧边栏收起态短标签 |
| `subtitle` | `string \| null` | 否 | `null` | 长度 `<=256`，副标题 |
| `icon` | `string \| null` | 否 | `null` | 图标名或图标 URL |
| `badge` | `MenuBadgeSchema \| null` | 否 | `null` | `{"text": string, "tone": "info" \| "warn"}` |
| `order` | `integer` | 否 | `100` | 同级排序权重（升序） |
| `visible` | `boolean` | 否 | `true` | 是否可见 |
| `defaultExpanded` | `boolean` | 否 | `true` | 分组默认展开状态 |
| `requiredRoles` | `string[] \| null` | 否 | `null` | 允许查看的角色白名单 |
| `children` | `MenuNodeSchema[] \| null` | 否 | `null` | 子节点列表（仅 `type="group"` 有效） |
| `action` | `MenuActionSchema \| null` | 否 | `null` | 动作配置（`open_tab`/`open_drawer`/`external_link`/`dispatch_command`） |
| `runtime` | `MenuRuntimeSchema \| null` | 否 | `null` | 运行时接入配置（`builtin`/`monorepo`/`iframe`） |

---

### 4.2 获取数据驱动菜单树

- **接口路径**：`GET /api/portal/menus`
- **功能描述**：读取数据库 `portal_menus` 与 `portal_meta(menu_version)`，结合请求头中的角色集合 (`X-User-Roles`) 过滤并组装多级嵌套树；无可见子节点的 `group` 会在常规模式下自动裁剪。
- **Query 参数**：

| 参数名 | 类型 | 必填 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- | :--- |
| `includeHidden` | `boolean` | 否 | `false` | 是否包含 `visible=false` 的节点与空分组（供后台菜单调试/编辑使用） |

- **响应示例（200 OK）**：
  ```json
  {
    "code": 0,
    "message": "ok",
    "data": {
      "version": "pg-1.0.0",
      "menus": [
        {
          "id": "overview",
          "type": "item",
          "title": "应用中心概览",
          "shortTitle": "概览",
          "subtitle": "M3 数据驱动架构 · PostgreSQL",
          "icon": "layout-dashboard",
          "badge": null,
          "order": 1,
          "visible": true,
          "defaultExpanded": true,
          "requiredRoles": null,
          "children": null,
          "action": { "type": "open_tab", "keepAlive": true },
          "runtime": { "mode": "builtin", "componentKey": "overview" }
        },
        {
          "id": "group-ops",
          "type": "group",
          "title": "运维与外部集成",
          "shortTitle": "集成",
          "icon": "folder",
          "order": 10,
          "visible": true,
          "defaultExpanded": true,
          "children": [
            {
              "id": "tool-terminal",
              "type": "item",
              "title": "Web 诊断终端",
              "shortTitle": "终端",
              "subtitle": "TypeScript · iframe #2 (常规页签)",
              "icon": "terminal",
              "badge": null,
              "order": 1,
              "visible": true,
              "action": { "type": "open_tab", "keepAlive": true },
              "runtime": {
                "mode": "iframe",
                "entry": "/embed/tool-terminal/?node={{node}}",
                "sandbox": "allow-scripts allow-same-origin allow-forms"
              }
            }
          ]
        }
      ]
    },
    "requestId": "req-a1b2c3d4e5f6"
  }
  ```

---

### 4.3 覆盖保存整棵菜单树

- **接口路径**：`PUT /api/portal/menus/tree`
- **功能描述**：接收完整的嵌套菜单数组，校验节点 ID 全局唯一性后拍平存入 `portal_menus`，同时生成新版本号 `pg-YYYYMMDDHHMMSS` 写入 `portal_meta`，返回最新生效的菜单树供前端热更新。
- **Request Body 示例**：
  ```json
  {
    "menus": [
      {
        "id": "overview",
        "type": "item",
        "title": "应用中心概览",
        "shortTitle": "概览",
        "icon": "layout-dashboard",
        "order": 1,
        "visible": true,
        "action": { "type": "open_tab", "keepAlive": true },
        "runtime": { "mode": "builtin", "componentKey": "overview" }
      }
    ]
  }
  ```
- **成功响应（200 OK）**：`message` 为 `"菜单配置已保存至 PostgreSQL"`，`data` 同 `MenuTreeResponse`（含新 `version`）。
- **异常响应**：
  - **重复节点 ID（400 Bad Request）**：
    ```json
    {
      "code": 20001,
      "message": "菜单配置存在重复 ID: tool-log",
      "data": null,
      "requestId": "req-8123fa99c001"
    }
    ```
  - **字段校验失败（422 Unprocessable Entity）**：`code = 10422`，`data` 返回 Pydantic 校验错误详情。

---

### 4.4 重置为默认菜单配置

- **接口路径**：`POST /api/portal/menus/reset`
- **功能描述**：将 `portal_menus` 全量恢复为系统初始种子数据（`INITIAL_MENU_SEED`），并递增 `menu_version`。
- **请求参数**：无
- **成功响应（200 OK）**：`message` 为 `"菜单配置已恢复默认"`，`data` 返回重置后的 `MenuTreeResponse`。

---

### 4.5 删除指定菜单节点及子树

- **接口路径**：`DELETE /api/portal/menus/{menu_id}`
- **功能描述**：删除指定 `menu_id` 的菜单节点；若该节点为 `group`，自动递归删除其下全部子孙节点，并递增 `menu_version`。
- **Path 参数**：`menu_id`（`string`，目标菜单 ID）
- **成功响应（200 OK）**：
  ```json
  {
    "code": 0,
    "message": "菜单节点已删除",
    "data": {
      "id": "group-ops",
      "deleted": 4
    },
    "requestId": "req-552100aabbcc"
  }
  ```
- **异常响应（404 Not Found）**：
  ```json
  {
    "code": 20404,
    "message": "菜单节点不存在: unknown-id",
    "data": null,
    "requestId": "req-552100aabbdd"
  }
  ```

---

### 4.6 获取全局诊断上下文字典

- **接口路径**：`GET /api/portal/context/options`
- **功能描述**：返回顶部过滤栏所需的集群、节点与时间窗下拉备选项（仅返回 `enabled = true` 的数据并按 `sort_order` 排序）。
- **请求参数**：无
- **响应示例（200 OK）**：
  ```json
  {
    "code": 0,
    "message": "ok",
    "data": {
      "clusters": [
        { "value": "prod-cn-east-01", "label": "prod-cn-east-01" },
        { "value": "prod-us-west-02", "label": "prod-us-west-02" },
        { "value": "staging-canary", "label": "staging-canary" }
      ],
      "nodes": [
        { "value": "node-k8s-worker-04", "label": "node-k8s-worker-04" },
        { "value": "node-k8s-worker-09", "label": "node-k8s-worker-09" },
        { "value": "node-redis-master-01", "label": "node-redis-master-01" }
      ],
      "timeRanges": [
        { "value": "15m", "label": "最近 15 分钟" },
        { "value": "1h", "label": "最近 1 小时" },
        { "value": "6h", "label": "最近 6 小时" }
      ]
    },
    "requestId": "req-998877665544"
  }
  ```

---

## 5. Workspace 跨应用分析交接与 Knowledge 模块接口

### 5.1 Workspace 模块连通性探针

- **接口路径**：`GET /api/workspace/hello`（[workspace/router.py](file:///home/antigravity/diag-platform-demo/backend/app/modules/workspace/router.py)）
- **响应示例（200 OK）**：
  ```json
  {
    "code": 0,
    "message": "ok",
    "data": {
      "module": "workspace",
      "greeting": "Hello from workspace module!",
      "operator": "platform-admin",
      "roles": ["admin"],
      "timestamp": "2026-12-13T13:20:00.123456+00:00"
    },
    "requestId": "req-112233445566"
  }
  ```

### 5.2 创建跨工具分析上下文存证（Claim-Check）

- **接口路径**：`POST /api/workspace/handoffs`
- **功能描述**：将源工具（子应用 A）提交的标准化五要素诊断分析上下文持久化到 `workspace_handoffs`（默认 7 天 TTL），返回短句柄 `handoffId` 供前端透传并同步 URL。
- **Request Body 示例**：
  ```json
  {
    "sourceToolId": "tool-inspector",
    "targetToolId": "tool-terminal",
    "ttlSeconds": 604800,
    "context": {
      "target": {
        "fileId": "file_parquet_ev-1_20261214",
        "fileName": "order-gateway_tr-98f2a1.parquet",
        "format": "parquet",
        "sizeBytes": 482344960,
        "storageUri": "s3://diag-lake/prod-cn-east-01/order-gateway.parquet"
      },
      "focus": {
        "rowRange": [1200, 1500],
        "columns": ["timestamp", "upstream_addr", "pool_wait_ms", "status"],
        "traceId": "tr-98f2a1",
        "highlightKeys": ["order-gateway", "netstat"]
      },
      "filters": {
        "cluster": "prod-cn-east-01",
        "node": "node-k8s-worker-04",
        "severity": "ERR"
      },
      "findings": {
        "anomalyType": "order-gateway",
        "severity": "critical",
        "summary": "Upstream inventory-rpc 连接池耗尽 (3000ms 超时)",
        "suspectSamples": [
          { "row": 1204, "node": "node-k8s-worker-04", "latencyMs": 3002 }
        ]
      }
    }
  }
  ```
- **响应示例（200 OK）**：`data` 返回完整 `HandoffResponse`（含服务端生成的 `handoffId: "hf_..."`、`createdBy`、`createdAt`、`expiresAt`）。

### 5.3 获取分析上下文快照

- **接口路径**：`GET /api/workspace/handoffs/{handoff_id}`
- **功能描述**：供目标工具（子应用 B）通过 `client.resolveHandoff(handoffId)` 还原完整分析现场；若句柄不存在返回 `404 (code: 30404)`，若超过 `expires_at` 返回 `410 (code: 30410)`。
- **列表检索接口**：`GET /api/workspace/handoffs?limit=20` 返回近期未过期的交接记录。

### 5.4 Knowledge 模块连通性探针（骨架）

- **接口路径**：`GET /api/knowledge/hello`（[knowledge/router.py](file:///home/antigravity/diag-platform-demo/backend/app/modules/knowledge/router.py)）
- **当前定位**：验证 Knowledge 模块路由挂载与用户身份透传；后续将扩展排障手册（Runbook）CRUD 与标签检索接口。
- **响应示例（200 OK）**：
  ```json
  {
    "code": 0,
    "message": "ok",
    "data": {
      "module": "knowledge",
      "greeting": "Hello from knowledge module!",
      "operator": "platform-admin",
      "roles": ["admin"],
      "timestamp": "2026-12-13T13:20:01.654321+00:00"
    },
    "requestId": "req-665544332211"
  }
  ```
