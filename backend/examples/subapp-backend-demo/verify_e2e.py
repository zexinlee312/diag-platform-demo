import json
import sys
from typing import Any, Dict

from diaghub_sdk import DiagHubApiError, DiagHubClient, UserContext
import httpx

MAIN_BASE_URL = "http://127.0.0.1:8000"
SUBAPP_BASE_URL = "http://127.0.0.1:8100"


def main() -> None:
    print("1) 检查子应用后端存活 & 主应用连通性...")
    health = httpx.get(f"{SUBAPP_BASE_URL}/subapp/health", timeout=5.0)
    health.raise_for_status()
    print("   subapp/health ->", json.dumps(health.json(), ensure_ascii=False))

    print("2) 模拟子应用 A 前端触发：仅传轻量意图 -> A 后端组装完整上下文并存证...")
    headers = {
        "X-User-Id": "u-sre-007",
        "X-Username": "alice",
        "X-User-Roles": "sre",
        "X-Request-ID": "req-demo-e2e-001",
    }
    res_a = httpx.post(
        f"{SUBAPP_BASE_URL}/subapp-a/analyze-and-handoff",
        json={
            "fileId": "node-k8s-worker-04-latency.json",
            "targetToolId": "tool-terminal",
            "thresholdMs": 300,
        },
        headers=headers,
        timeout=5.0,
    )
    res_a.raise_for_status()
    handoff_info: Dict[str, Any] = res_a.json()
    context_id = handoff_info["contextId"]
    print("   subapp-a/analyze-and-handoff -> contextId =", context_id)

    print("3) 模拟子应用 B 凭 contextId 从主应用还原完整上下文并二次计算...")
    res_b = httpx.get(
        f"{SUBAPP_BASE_URL}/subapp-b/restore/{context_id}",
        headers=headers,
        timeout=5.0,
    )
    res_b.raise_for_status()
    print("   subapp-b/restore ->", json.dumps(res_b.json(), ensure_ascii=False))

    print("4) 校验 S2S 越权防护：非目标工具 tool-health 尝试读取应被拒绝 (403 / 30403)...")
    with DiagHubClient(
        base_url=MAIN_BASE_URL,
        app_id="tool-health",
        app_secret="dev-secret-health",
        default_user=UserContext(user_id="u-sre-007", username="alice", roles=["sre"]),
    ) as rogue_client:
        try:
            rogue_client.workspace.get_context(context_id)
            print("   ERROR: 预期 403 越权拦截未触发!", file=sys.stderr)
            sys.exit(1)
        except DiagHubApiError as exc:
            assert exc.status_code == 403 and exc.code == 30403
            print(f"   已成功拦截越权读取: code={exc.code}, message={exc.message}")

    print("5) 校验 S2S 凭据错误拦截：错误 app_secret 应返回 401 / 10401...")
    with DiagHubClient(
        base_url=MAIN_BASE_URL,
        app_id="tool-terminal",
        app_secret="wrong-secret",
    ) as bad_client:
        try:
            bad_client.workspace.get_context(context_id)
            print("   ERROR: 预期 401 鉴权拦截未触发!", file=sys.stderr)
            sys.exit(1)
        except DiagHubApiError as exc:
            assert exc.status_code == 401 and exc.code == 10401
            print(f"   已成功拦截无效凭据: code={exc.code}, message={exc.message}")

    print("\nALL E2E CHECKS PASSED!")


if __name__ == "__main__":
    main()
