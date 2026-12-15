# diaghub-sdk（Python 3.9+）

DiagHub 统一诊断应用中心提供给**子应用后端**的轻量 HTTP SDK，支持同步与异步调用，默认兼容 Python 3.9+。

## 安装方式

```bash
# 方式 1：本地开发可编辑安装
pip install -e backend/sdk/diaghub-sdk

# 方式 2：从 Git 仓库子目录直接安装（适合无私有 PyPI 时给独立子应用使用）
pip install "diaghub-sdk @ git+https://github.com/zexinlee312/diag-platform-demo.git@main#subdirectory=backend/sdk/diaghub-sdk"
```

## 快速示例

```python
from diaghub_sdk import DataTarget, DiagHubClient, FindingsSummary, FocusSlice, HandoffContextPayload

with DiagHubClient(
    base_url="http://127.0.0.1:8000",
    app_id="tool-inspector",
    app_secret="dev-secret-inspector",
) as client:
    saved = client.workspace.save_context(
        target_tool_id="tool-terminal",
        context=HandoffContextPayload(
            target=DataTarget(fileId="trace-20261215-01.json", fileName="trace-20261215-01.json"),
            focus=FocusSlice(rowRange=(120, 260), columns=["latency_ms", "cpu_pct"]),
            findings=FindingsSummary(severity="warning", summary="发现 P99 延迟尖刺"),
        ),
    )
    print("contextId =", saved.handoffId)
```
