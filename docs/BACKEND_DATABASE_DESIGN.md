# DiagHub 统一诊断应用中心 — 后端数据库设计文档

> **文档版本**：v1.0  
> **适用仓库**：`diag-platform-demo`（`main` 分支）  
> **数据库选型**：PostgreSQL 16（`postgres:16-alpine`） · SQLAlchemy 2.0（`asyncpg` 异步驱动） · Alembic 1.14+

---

## 1. 设计原则与架构约束

### 1.1 模块化单体与表隔离规范

针对当前 ≤1000 名用户的平台规模，后端采用 **模块化单体（Modular Monolith）** 架构，共享单个 PostgreSQL 实例与数据库（`diag_db`），但在数据访问层严格遵守以下规范：

1. **物理表命名前缀隔离**：所有业务表按所属领域模块强制加前缀——当前已实现 `portal_*`（Portal 模块），后续模块依次采用 `workspace_*`（Workspace 模块）与 `knowledge_*`（Knowledge 模块）。
2. **禁止跨模块直查表**：其他业务模块（如 `workspace` / `knowledge`）禁止直接 Import 其他模块的 ORM 模型或编写跨模块 `JOIN` SQL，必须通过对应模块的 Domain Service（如 `PortalService`）或内部 API 交互，为未来按需拆分为独立微服务与独立库保留清晰边界。
3. **关系字段 + JSONB 混合建模**：主流程筛选、排序、层级组装等结构化字段（如 `parent_id`、`type`、`sort_order`、`visible`）采用强类型关系列并建索引；动态配置或半结构化扩展载荷（如 `badge`、`required_roles`、`action`、`runtime`）使用 PostgreSQL 原生 **`JSONB`** 存储，兼顾查询性能与菜单能力演进的灵活性。

### 1.2 连接池与运行期配置

由 [database.py](file:///home/antigravity/diag-platform-demo/backend/app/core/database.py) 与 [config.py](file:///home/antigravity/diag-platform-demo/backend/app/core/config.py) 管理：
- **默认连接串**：`postgresql+asyncpg://diag:diag_pass@127.0.0.1:5432/diag_db`（可通过环境变量 `DATABASE_URL` 覆盖）
- **异步引擎参数**：`pool_pre_ping=True`（防断连探活）、`pool_size=5`、`max_overflow=10`
- **会话策略**：`expire_on_commit=False`、`autoflush=False`，按请求生命周期通过 `Depends(get_db)` 注入 `AsyncSession`

---

## 2. 数据库 ER 概念模型

当前阶段 `portal` 模块为核心持久化实现，包含 3 张强内聚实体表；`portal_menus` 通过自关联 `parent_id` 构成多级菜单树，`portal_meta` 维护平台配置版本号用于前端热更新，`portal_context_options` 维护顶栏全局诊断上下文可选字典。

```mermaid
erDiagram
    portal_menus {
        varchar(64) id PK "菜单节点唯一标识"
        varchar(64) parent_id FK "父节点ID（NULL表示根节点）"
        varchar(16) type "节点类型: group | item"
        varchar(128) title "菜单展示标题"
        varchar(32) short_title "收起态 Rail 短标题"
        varchar(256) subtitle "副标题/模式说明"
        varchar(256) icon "图标名或远程SVG URL"
        jsonb badge "角标配置 {text, tone}"
        integer sort_order "同级排序权重"
        boolean visible "是否可见"
        boolean default_expanded "分组默认是否展开"
        jsonb required_roles "可见角色白名单 string[]"
        jsonb action "交互行为配置"
        jsonb runtime "运行时接入模式配置"
        timestamptz created_at "创建时间(UTC)"
        timestamptz updated_at "更新时间(UTC)"
    }

    portal_meta {
        varchar(64) key PK "元数据键名(如 menu_version)"
        varchar(256) value "元数据值(如 pg-1.0.0)"
        timestamptz updated_at "更新时间(UTC)"
    }

    portal_context_options {
        integer id PK "自增主键"
        varchar(32) category "字典分类: cluster | node | time_range"
        varchar(128) value "选项提交值"
        varchar(128) label "选项显示文案"
        integer sort_order "同分类排序权重"
        boolean enabled "是否启用"
    }

    workspace_handoffs {
        varchar(32) id PK "交接短句柄(如 hf_9a8b7c123456)"
        varchar(64) source_tool_id "发起工具ID"
        varchar(64) target_tool_id "目标工具ID"
        varchar(128) file_id "关联数据文件ID"
        varchar(256) file_name "文件名"
        text summary "前置诊断结论摘要"
        jsonb payload "完整分析上下文JSONB"
        varchar(64) created_by "发起人ID"
        timestamptz created_at "创建时间(UTC)"
        timestamptz expires_at "过期时间(UTC)"
    }

    portal_menus ||--o{ portal_menus : "parent_id 自关联树"
```

---

## 3. 表结构详细定义（已实现）

### 3.1 `portal_menus`（数据驱动菜单节点表）

对应 ORM 类：`app.modules.portal.models.PortalMenu`

| 字段名 | PostgreSQL 类型 | 约束 / 默认值 | 索引 | 说明 |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(64)` | `PRIMARY KEY` | PK | 菜单节点唯一业务 ID（如 `overview`、`tool-log`） |
| `parent_id` | `VARCHAR(64)` | `NULL` | `ix_portal_menus_parent_id` | 父分组 ID，`NULL` 表示顶级节点 |
| `type` | `VARCHAR(16)` | `NOT NULL`, default `'item'` | — | 节点类型：`group`（目录分组）\| `item`（可执行菜单项） |
| `title` | `VARCHAR(128)` | `NOT NULL` | — | 展开态显示名称 |
| `short_title` | `VARCHAR(32)` | `NULL` | — | 侧边栏收起态（Navigation Rail）显示短名 |
| `subtitle` | `VARCHAR(256)` | `NULL` | — | 辅助描述文本（如运行模式、技术栈说明） |
| `icon` | `VARCHAR(256)` | `NULL` | — | 图标名（如 `layout-dashboard`）或 `http(s)://`/`/` 开头的 SVG URL |
| `badge` | `JSONB` | `NULL` | — | 菜单角标配置，结构见 4.1 节 |
| `sort_order` | `INTEGER` | `NOT NULL`, default `100` | — | 同级兄弟节点升序权重（结合 `id` 保证排序确定性） |
| `visible` | `BOOLEAN` | `NOT NULL`, default `true` | — | 是否对普通查询可见（管理调试可通过 `includeHidden=true` 查看） |
| `default_expanded` | `BOOLEAN` | `NOT NULL`, default `true` | — | 当 `type='group'` 时是否默认展开 |
| `required_roles` | `JSONB` | `NULL` | — | 角色访问白名单（如 `["sre", "admin"]`），`NULL` 或空数组代表全员可见 |
| `action` | `JSONB` | `NULL` | — | 点击菜单触发的交互行为配置，结构见 4.2 节 |
| `runtime` | `JSONB` | `NULL` | — | 工具承载容器与运行时配置，结构见 4.3 节 |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` | — | 创建时间（UTC） |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` | — | 最近更新时间（UTC） |

> **设计说明**：`parent_id` 未加数据库强外键约束而由服务层树拍平校验（`replace_menu_tree`）与级联 DFS 删除（`delete_menu_tree`）维护完整性，以便整树覆盖更新时支持一次批量 `DELETE + INSERT` 原子提交，避免拓扑序插入冲突。

---

### 3.2 `portal_meta`（平台元数据键值表）

对应 ORM 类：`app.modules.portal.models.PortalMeta`

| 字段名 | PostgreSQL 类型 | 约束 / 默认值 | 索引 | 说明 |
| :--- | :--- | :--- | :--- | :--- |
| `key` | `VARCHAR(64)` | `PRIMARY KEY` | PK | 元数据键名；当前内置键为 `'menu_version'` |
| `value` | `VARCHAR(256)` | `NOT NULL` | — | 元数据值；菜单每次保存/重置/删除均生成 `pg-YYYYMMDDHHMMSS` 新版本号 |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` | — | 最近更新时间（UTC） |

---

### 3.3 `portal_context_options`（全局诊断上下文选项字典表）

对应 ORM 类：`app.modules.portal.models.PortalContextOption`

| 字段名 | PostgreSQL 类型 | 约束 / 默认值 | 索引 | 说明 |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `PRIMARY KEY`, `AUTOINCREMENT` | PK | 自增主键 |
| `category` | `VARCHAR(32)` | `NOT NULL` | `ix_portal_context_options_category` | 上下文维度分类：`cluster` \| `node` \| `time_range` |
| `value` | `VARCHAR(128)` | `NOT NULL` | — | 下拉选项实际传递值（同步至 `globalContext` 并用于 URL 插值） |
| `label` | `VARCHAR(128)` | `NOT NULL` | — | 下拉选项前端展示标签 |
| `sort_order` | `INTEGER` | `NOT NULL`, default `100` | — | 同分类下升序排序权重 |
| `enabled` | `BOOLEAN` | `NOT NULL`, default `true` | — | 是否启用；查询接口默认仅返回 `enabled = true` 的记录 |

---

### 3.4 `workspace_handoffs`（跨工具分析上下文交接快照表）

对应 ORM 类：`app.modules.workspace.models.WorkspaceHandoff`

| 字段名 | PostgreSQL 类型 | 约束 / 默认值 | 索引 | 说明 |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(32)` | `PRIMARY KEY` | PK | 交接短句柄（格式 `hf_<12位hex>`，供 URL / 前端句柄透传） |
| `source_tool_id` | `VARCHAR(64)` | `NOT NULL` | `ix_workspace_handoffs_source_tool_id` | 发起交接的源工具 ID（如 `tool-inspector`） |
| `target_tool_id` | `VARCHAR(64)` | `NOT NULL` | `ix_workspace_handoffs_target_tool_id` | 目标接收工具 ID（如 `tool-terminal`） |
| `file_id` | `VARCHAR(128)` | `NOT NULL` | `ix_workspace_handoffs_file_id` | 关联底层分析数据文件唯一标识（不存文件本体） |
| `file_name` | `VARCHAR(256)` | `NULL` | — | 数据文件展示名称 |
| `summary` | `TEXT` | `NULL` | — | 前置分析结论文字摘要（冗余字段，便于历史列表直接检索展示） |
| `payload` | `JSONB` | `NOT NULL` | — | 完整标准化分析上下文载荷（`target` / `focus` / `filters` / `findings` / `globalContext`） |
| `created_by` | `VARCHAR(64)` | `NOT NULL` | `ix_workspace_handoffs_created_by` | 发起交接的操作用户 ID |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` | — | 创建时间（UTC） |
| `expires_at` | `TIMESTAMPTZ` | `NOT NULL` | `ix_workspace_handoffs_expires_at` | 过期失效时间（默认 7 天 TTL，超时后接口返回 `410`） |

---

## 4. `JSONB` 字段内部契约规范

### 4.1 `portal_menus.badge`

```json
{
  "text": "NEW",
  "tone": "info"
}
```
- `text`: `string`，角标文本（如 `"NEW"`、`"RPC"`）。
- `tone`: `"info" | "warn"`，角标视觉语义色调，默认 `"info"`。

### 4.2 `portal_menus.action`

| 字段 | 类型 | 适用 `type` | 说明 |
| :--- | :--- | :--- | :--- |
| `type` | `"open_tab" \| "open_drawer" \| "external_link" \| "dispatch_command"` | 全部 | 点击菜单执行的动作类型（默认 `open_tab`） |
| `keepAlive` | `boolean` | `open_tab` | 是否保活（切换页签不销毁状态） |
| `defaultParams` | `Record<string, string>` | `open_tab` / `open_drawer` | 打开工具时透传的默认参数（如 `{"autoScan": "1"}`） |
| `drawerWidth` | `string` | `open_drawer` | 右侧抽屉宽度（如 `"640px"`） |
| `url` | `string` | `external_link` | 外部跳转地址，支持 `{{cluster}}` / `{{node}}` / `{{timeRange}}` 插值 |
| `target` | `"_blank" \| "_self"` | `external_link` | 窗口打开目标，默认 `"_blank"` |
| `command` | `string` | `dispatch_command` | 触发的指令标识（如 `"capture_snapshot"`） |
| `confirmText` | `string` | `dispatch_command` | 执行前二次确认弹窗提示文案 |

### 4.3 `portal_menus.runtime`

| 字段 | 类型 | 适用 `mode` | 说明 |
| :--- | :--- | :--- | :--- |
| `mode` | `"builtin" \| "monorepo" \| "iframe"` | 全部 | 运行时承载模式 |
| `componentKey` | `string` | `builtin` / `monorepo` | 基座本地映射组件 Key（如 `"overview"`、`"tool-health"`） |
| `entry` | `string` | `iframe` | 子应用挂载入口（如 `"/embed/tool-inspector/?node={{node}}"`） |
| `sandbox` | `string` | `iframe` | HTML `iframe` `sandbox` 属性（如 `"allow-scripts allow-same-origin allow-forms"`） |

### 4.4 `workspace_handoffs.payload`

```json
{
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
      { "row": 1204, "latencyMs": 3002 }
    ]
  },
  "globalContext": {
    "cluster": "prod-cn-east-01",
    "node": "node-k8s-worker-04",
    "timeRange": "15m"
  }
}
```

---

## 5. 数据库迁移与初始化播种机制

### 5.1 Alembic 异步迁移

- 配置文件：[alembic.ini](file:///home/antigravity/diag-platform-demo/backend/alembic.ini) 与异步环境引导 [alembic/env.py](file:///home/antigravity/diag-platform-demo/backend/alembic/env.py)。
- 已落库迁移版本：
  - `0001_init_portal`（[0001_init_portal_tables.py](file:///home/antigravity/diag-platform-demo/backend/alembic/versions/0001_init_portal_tables.py)）：创建 `portal_menus`、`portal_meta`、`portal_context_options`。
  - `0002_workspace_handoffs`（[0002_add_workspace_handoffs.py](file:///home/antigravity/diag-platform-demo/backend/alembic/versions/0002_add_workspace_handoffs.py)）：创建 `workspace_handoffs` 表与 5 个查询/TTL 索引。
- 常用命令：
  ```bash
  # 应用全部迁移到最新版本
  .venv/bin/alembic upgrade head
  # 新增 ORM 模型后自动生成迁移脚本
  .venv/bin/alembic revision --autogenerate -m "add knowledge tables"
  ```

### 5.2 应用启动幂等初始化（`seed_portal_data`）

FastAPI 启动生命周期（[main.py](file:///home/antigravity/diag-platform-demo/backend/app/main.py) `lifespan`）会在确保表结构就绪后执行 [seed.py](file:///home/antigravity/diag-platform-demo/backend/app/modules/portal/seed.py) 中的 `seed_portal_data(db)`：
1. 若 `portal_menus` 记录数为 `0`，写入默认演示节点（涵盖 `builtin`、`monorepo`、`iframe` 及三级嵌套分组与 `dispatch_command`/`external_link`），并在 `portal_meta` 写入初始版本号 `menu_version = "pg-1.0.0"`。
2. 若 `portal_context_options` 记录数为 `0`，写入 3 个集群、3 个节点、3 个时间窗共 9 条默认上下文选项。
3. 支持通过管理接口 `POST /api/portal/menus/reset` 随时将菜单树重置为 `INITIAL_MENU_SEED`。

---

## 6. 业务查询逻辑与后续模块扩展预留

### 6.1 核心数据读写事务

| 操作 | 事务行为 |
| :--- | :--- |
| **菜单树加载**（`PortalRepository`） | `SELECT * FROM portal_menus ORDER BY sort_order ASC, id ASC` + 读取 `portal_meta('menu_version')` → 内存中按 `visible`、用户 `roles` 过滤并组装嵌套树（空分组自动隐藏，除非 `includeHidden=true`）。 |
| **整树覆盖保存**（`PortalRepository`） | 服务层先校验无重复 `id` 并将树拍平为邻接表 → 同事务内 `DELETE FROM portal_menus` → 批量 `add_all` → 更新 `portal_meta.menu_version` → `commit()`。 |
| **子树级联删除**（`PortalRepository`） | 读取全表构造邻接表 → DFS 收集目标节点及所有后代 ID → `DELETE FROM portal_menus WHERE id IN (...)` → 递增版本号 → `commit()`。 |
| **分析交接存证与读取**（`WorkspaceRepository`） | 写入 `workspace_handoffs` 时生成 `hf_<12位hex>` 与 `expires_at`；读取时校验记录存在性及 `expires_at > now()`（过期抛出 `30410`）。 |

### 6.2 后续模块演进表前缀规划（预留）

- **Workspace 模块（`workspace_*`）**：在已有 `workspace_handoffs` 基础上，后续可扩展 `workspace_user_prefs`（用户快捷收藏/默认上下文）、`workspace_diag_tasks`（异步诊断快照指令执行记录与产物路径）及定时清理过期 `handoffs` 任务。
- **Knowledge 模块（`knowledge_*`）**：当前仅开放 `/hello` 探针，后续可扩展 `knowledge_runbooks`（排障手册文档、关联工具 ID 与上下文 Tag，用于替换当前菜单中的占位外链 `https://example.com/runbook`）。
