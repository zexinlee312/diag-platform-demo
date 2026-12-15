# 轻量化子应用后端 Demo（Python 3.9+）

用于验证 **“子应用后端组装完整上下文 -> 调 `diaghub-sdk` 保存到主应用后端获取 `contextId` -> 目标子应用后端凭 `contextId` 还原上下文”** 的完整后端到后端（S2S）通信链路。

## 启动与验证步骤

### 1. 确保主应用后端已运行在 `8000` 端口

```bash
cd backend
uvicorn app.main:app --reload --port 8000
```

### 2. 创建子应用独立 Python 3.9+ 虚拟环境并启动 Demo（`8100` 端口）

```bash
cd backend/examples/subapp-backend-demo
python -m venv .venv
source .venv/bin/activate  # Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements.txt

uvicorn app:app --reload --port 8100
```

### 3. 运行一键链路验证脚本

另开终端激活同一个 `.venv` 后运行：

```bash
python verify_e2e.py
```

脚本会依次验证：
1. `GET /subapp/health`（子应用通过 `diaghub-sdk` 探测主应用连通性）
2. `POST /subapp-a/analyze-and-handoff`（子应用 A 后端封装 `storageUri` / `checksum` / 异常样本 -> 调用主应用存证返回 `contextId`）
3. `GET /subapp-b/restore/{contextId}`（子应用 B 后端凭 `contextId` 向主应用拉取上下文并完成二次计算）
4. S2S 防越权与服务凭据校验（非目标工具 `403 / 30403`、错误密钥 `401 / 10401`）
