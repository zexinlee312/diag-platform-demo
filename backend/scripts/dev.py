"""
跨平台（Windows / macOS / Linux）一键并发启动 3 个 FastAPI 微服务：
  - portal-service    :8001
  - workspace-service :8002
  - knowledge-service :8003

用法（激活 backend/.venv 后执行）：
  python scripts/dev.py
"""
from __future__ import annotations

import signal
import subprocess
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent

SERVICES = [
    ("portal-service", BACKEND_DIR / "services" / "portal-service", 8001),
    ("workspace-service", BACKEND_DIR / "services" / "workspace-service", 8002),
    ("knowledge-service", BACKEND_DIR / "services" / "knowledge-service", 8003),
]


def main() -> None:
    procs: list[subprocess.Popen] = []

    def shutdown(*_args) -> None:
        print("\n[dev.py] 正在停止所有后端微服务...")
        for proc in procs:
            if proc.poll() is None:
                proc.terminate()
        for proc in procs:
            try:
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                proc.kill()
        sys.exit(0)

    signal.signal(signal.SIGINT, shutdown)
    signal.signal(signal.SIGTERM, shutdown)

    for name, cwd, port in SERVICES:
        cmd = [
            sys.executable,
            "-m",
            "uvicorn",
            "app.main:app",
            "--host",
            "0.0.0.0",
            "--port",
            str(port),
            "--reload",
        ]
        print(f"[dev.py] 启动 {name} -> http://127.0.0.1:{port}")
        procs.append(subprocess.Popen(cmd, cwd=str(cwd)))

    try:
        for proc in procs:
            proc.wait()
    except KeyboardInterrupt:
        shutdown()


if __name__ == "__main__":
    main()
