import subprocess
import sys
from pathlib import Path

if __name__ == "__main__":
    for args in (["ruff", "check", "."], ["mypy", "."], ["pytest", "-q"]):
        subprocess.run([sys.executable, "-m", *args], check=True, cwd=Path(__file__).parent)
