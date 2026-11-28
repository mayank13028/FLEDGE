"""Exercise real loopback HTTP and the existing TypeScript client when its dependencies are installed."""

import os
import secrets
import shutil
import socket
import subprocess
import sys
import time
from pathlib import Path

import httpx
import pytest

ROOT = Path(__file__).resolve().parents[1]


def test_live_backend_contract():
    node = shutil.which("node")
    loader = ROOT.parent / "backend/node_modules/tsx/dist/loader.mjs"
    if not node or not loader.exists():
        pytest.skip("Backend node dependencies required for cross-service test")
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
    url = f"http://127.0.0.1:{port}"
    env = {
        **os.environ,
        "AI_MODULE_API_KEY": secrets.token_urlsafe(32),
        "AI_MODULE_URL": url,
        "PROVIDER": "mock",
        "FALLBACK_PROVIDER": "mock",
    }
    proc = subprocess.Popen(
        [
            sys.executable,
            "-m",
            "uvicorn",
            "app.main:app",
            "--host",
            "127.0.0.1",
            "--port",
            str(port),
            "--no-access-log",
        ],
        cwd=ROOT,
        env=env,
    )
    try:
        with httpx.Client(timeout=1, trust_env=False) as client:
            for _ in range(100):
                if proc.poll() is not None:
                    pytest.fail("Evaluation service exited during startup")
                try:
                    if client.get(url + "/health").status_code == 200:
                        break
                except httpx.TransportError:
                    pass
                time.sleep(0.1)
            else:
                pytest.fail("Service did not become ready")
        subprocess.run(
            [node, "--import", loader.as_uri(), "tests/backend-contract.mjs"],
            env=env,
            cwd=ROOT,
            check=True,
            timeout=45,
        )
    finally:
        proc.terminate()
        proc.wait(timeout=15)
