# DiagHub · 统一诊断应用中心全栈打样工程 (`main` 分支)

前后端同仓架构打样，演示 **Vue 3 TSX + Element Plus + Material Design 3 多前端混合架构** 与 **Python + FastAPI + PostgreSQL 微服务后端** 的完整闭环。

## 仓库目录结构

```text
diag-platform-demo/
├── docker-compose.yml              # 一键拉起 PostgreSQL 16（自动初始化 3 个独立库）
├── nginx.conf.example              # 生产环境前后端同域网关路由示例
├── frontend/                       # pnpm Monorepo 前端工程
│   ├── apps/
│   │   ├── portal/                 # [5173] Vue 3 TSX + Element Plus + M3 主应用基座
│   │   ├── tool-log/               # [5174] Vue 3 日志诊断服务（Wujie 微前端）
│   │   ├── tool-metrics/           # [5175] React 18 链路诊断服务（Wujie 异构微前端）
│   │   └── tool-terminal/          # [5176] 原生 JS Web 终端（iframe 零改造接入）
│   └── packages/
│       ├── diag-sdk/               # 统一跨应用通信 SDK
│       └── tool-health/            # Monorepo 内部业务子包（懒加载 + KeepAlive）
└── backend/                        # Python + FastAPI + PostgreSQL 微服务工程
    ├── requirements.txt            # 本地开发统一 venv 依赖
    ├── scripts/
    │   ├── init-db.sql             # 初始化 portal_db / workspace_db / knowledge_db
    │   └── dev.py                  # 跨平台一键并发启动 3 个 FastAPI 服务
    ├── libs/
    │   └── diag_common/            # 公共底座（统一 ApiResult、异常处理、Request-ID、鉴权依赖）
    └── services/
        ├── portal-service/         # [8001] 基础设施服务（PostgreSQL 持久化菜单树 + 上下文配置 + Alembic）
        ├── workspace-service/      # [8002] 工作台服务（已搭建框架 + /api/workspace/hello 测试接口）
        └── knowledge-service/      # [8003] 知识库服务（已搭建框架 + /api/knowledge/hello 测试接口）
```

---

## 快速启动

### 1. 启动 PostgreSQL 数据库

```bash
docker compose up -d postgres
```

> 自动初始化 3 个独立数据库：`portal_db`、`workspace_db`、`knowledge_db`（默认账号 `diag` / `diag_pass`，端口 `5432`）。

### 2. 启动后端微服务（Python `venv`）

```bash
cd backend
python -m venv .venv

# Windows (PowerShell):
.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

pip install -r requirements.txt

# 可选：手动执行 Alembic 数据库迁移（PortalService 启动时也会自动建表并写入默认种子数据）
cd services/portal-service && alembic upgrade head && cd ../..

# 一键并发启动 3 个 FastAPI 微服务（8001 / 8002 / 8003）
python scripts/dev.py
```

启动后可访问各服务 Swagger 文档与测试接口：
* **PortalService**：`http://127.0.0.1:8001/api/portal/docs` · `GET /api/portal/menus` · `GET /api/portal/context/options`
* **WorkspaceService**：`http://127.0.0.1:8002/api/workspace/docs` · `GET /api/workspace/hello`
* **KnowledgeService**：`http://127.0.0.1:8003/api/knowledge/docs` · `GET /api/knowledge/hello`

### 3. 启动前端多服务（pnpm）

```bash
cd frontend
pnpm install
pnpm dev
```

启动后访问统一入口 `http://localhost:5173`，主应用会自动通过同域代理连接 `PortalService` 读取与持久化 PostgreSQL 中的菜单配置。
