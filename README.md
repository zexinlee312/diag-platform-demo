# DiagHub · 统一诊断应用中心全栈打样工程 (`main` 分支)

前后端同仓架构打样，演示 **Vue 3 TSX + Element Plus + Material Design 3（Monorepo + 双 iframe 跨应用通信）** 与 **Python + FastAPI + PostgreSQL 模块化单体后端** 的完整闭环。

> **其他保留参考分支**：
> * `archive/wujie-microfrontend`：含 Wujie 微前端（Vue 3 `tool-log` + React 18 `tool-metrics`）的完整三层架构存档
> * `feat/iframe-edition`：纯 iframe 前端接入方案（无微前端框架）
> * `archive/microservices-backend`：FastAPI 多微服务拆分版后端（3 服务 + 3 独立数据库）

## 仓库目录结构

```text
diag-platform-demo/
├── docker-compose.yml              # 一键拉起 PostgreSQL 16（单库 diag_db）
├── nginx.conf.example              # 生产环境前后端同域网关路由示例
├── frontend/                       # pnpm Monorepo 前端工程
│   ├── apps/
│   │   ├── portal/                 # [5173] Vue 3 TSX + Element Plus + M3 主应用基座
│   │   ├── tool-inspector/         # [5177] TypeScript JSON 时序分析台 A（SVG 折线绘图 + 弹窗交接）
│   │   └── tool-terminal/          # [5176] TypeScript JSON 分布分析台 B（阈值柱状绘图 + 上下文拉取）
│   └── packages/
│       ├── diag-sdk/               # @diag/sdk (TypeScript v2)：统一跨应用消息/RPC/PubSub SDK
│       └── tool-health/            # @diag/tool-health：Monorepo 内部业务子包（懒加载 + KeepAlive）
└── backend/                        # Python + FastAPI + PostgreSQL 模块化单体后端
    ├── requirements.txt            # 单 venv 依赖清单
    ├── .env.example
    ├── alembic.ini & alembic/      # 统一数据库迁移管理
    └── app/
        ├── main.py                 # FastAPI 统一入口（port 8000）
        ├── core/                   # 公共底座（config / database / ApiResult / 异常 / 鉴权 / Request-ID）
        └── modules/                # 按业务领域高内聚分模块（表名按模块前缀隔离）
            ├── portal/             # /api/portal/*    (PostgreSQL 持久化菜单树 + 上下文配置)
            ├── workspace/          # /api/workspace/* (HelloWorld 测试接口，预留工作台与会话)
            └── knowledge/          # /api/knowledge/* (HelloWorld 测试接口，预留知识库)
```

---

## 快速启动

### 1. 启动 PostgreSQL 数据库

```bash
docker compose up -d postgres
```

> 默认数据库 `diag_db`，账号 `diag` / `diag_pass`，端口 `5432`。

### 2. 启动后端模块化单体（Python 3.9+ `venv`）

```bash
cd backend
python -m venv .venv

# Windows (PowerShell):
.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

pip install -r requirements.txt

# 可选：手动执行 Alembic 数据库迁移（应用启动时也会自动建表并写入默认种子数据）
alembic upgrade head

# 单命令启动全部后端模块（Portal + Workspace + Knowledge）
uvicorn app.main:app --reload --port 8000
```

启动后访问统一 Swagger 接口文档：`http://127.0.0.1:8000/api/docs`
* 健康检查：`GET /api/health`
* Portal 模块：`GET /api/portal/menus`、`PUT /api/portal/menus/tree`、`POST /api/portal/menus/reset`、`GET /api/portal/context/options`
* Workspace 模块：`GET /api/workspace/hello`
* Knowledge 模块：`GET /api/knowledge/hello`

### 3. 启动前端多服务（pnpm）

```bash
cd frontend
pnpm install
pnpm dev
```

启动后访问统一入口 `http://localhost:5173`，主应用自动通过 `/api` 同域代理连接 FastAPI 模块化单体后端。
