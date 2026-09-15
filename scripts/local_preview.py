"""Run both local demo services together; keep this terminal open."""

import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys
import time
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
FRONT = ROOT / "frontend"
BACK = ROOT / "backend"
WORK = ROOT.parent.parent / "work"
DATA = Path(
    os.environ.get(
        "ASLI_LOCAL_DATA",
        str(
            WORK / "asli-local-data"
            if WORK.is_dir()
            else ROOT.parent / ".asli-ageing-fest-data"
        ),
    )
).resolve()
URL = "http://127.0.0.1:3000"


def healthy(url):
    try:
        with urllib.request.urlopen(url, timeout=2) as response:
            return response.status == 200
    except Exception:
        return False


def available(port):
    with socket.socket() as sock:
        try:
            sock.bind(("127.0.0.1", port))
            return True
        except OSError:
            return False


def main():
    if healthy(URL + "/api/health") and healthy(URL):
        print("ASLI is already running: " + URL, flush=True)
        return
    if not all(available(port) for port in (3000, 8000)):
        raise RuntimeError(
            "Port 3000 or 8000 is already occupied. Stop the old preview, then run this launcher again."
        )
    node = shutil.which("node")
    if not node:
        bundled = (
            Path.home()
            / ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node"
        )
        if bundled.exists():
            node = str(bundled)
    if not node:
        raise RuntimeError("Install Node.js 22 or newer first.")
    if not (FRONT / "node_modules/next/dist/bin/next").exists():
        raise RuntimeError("Run pnpm install --frozen-lockfile in frontend first.")
    DATA.mkdir(parents=True, exist_ok=True)
    # Preserve older in-project demo data if present on first launch.
    if not (DATA / "asli.db").exists() and (BACK / "asli.db").exists():
        import sqlite3

        with (
            sqlite3.connect(BACK / "asli.db") as old,
            sqlite3.connect(DATA / "asli.db") as new,
        ):
            old.backup(new)
        if (BACK / "uploads").is_dir():
            shutil.copytree(BACK / "uploads", DATA / "uploads", dirs_exist_ok=True)
    env = {
        **os.environ,
        "DATABASE_URL": "sqlite:///" + str(DATA / "asli.db"),
        "UPLOAD_DIR": str(DATA / "uploads"),
        "DEMO_MODE": "true",
        "COOKIE_SECURE": "false",
        "APP_ORIGIN": URL,
        "API_INTERNAL_URL": "http://127.0.0.1:8000",
        "HOSTNAME": "127.0.0.1",
        "PORT": "3000",
        "NEXT_TELEMETRY_DISABLED": "1",
    }
    env["PATH"] = str(Path(node).parent) + os.pathsep + os.environ.get("PATH", "")
    print("Preparing ASLI local demo. Data is preserved in " + str(DATA), flush=True)
    subprocess.run(
        [sys.executable, "-m", "alembic", "upgrade", "head"],
        cwd=BACK,
        env=env,
        check=True,
    )
    subprocess.run([sys.executable, "-m", "app.seed"], cwd=BACK, env=env, check=True)
    subprocess.run(
        [node, "node_modules/next/dist/bin/next", "build"],
        cwd=FRONT,
        env=env,
        check=True,
    )
    children = []
    with (
        (DATA / "backend.log").open("a") as blog,
        (DATA / "frontend.log").open("a") as flog,
    ):
        try:
            children.append(
                subprocess.Popen(
                    [
                        sys.executable,
                        "-m",
                        "uvicorn",
                        "app.main:app",
                        "--host",
                        "127.0.0.1",
                        "--port",
                        "8000",
                    ],
                    cwd=BACK,
                    env=env,
                    stdout=blog,
                    stderr=subprocess.STDOUT,
                )
            )
            children.append(
                subprocess.Popen(
                    [node, "scripts/start.mjs"],
                    cwd=FRONT,
                    env=env,
                    stdout=flog,
                    stderr=subprocess.STDOUT,
                )
            )
            deadline = time.monotonic() + 45
            while not (healthy(URL + "/api/health") and healthy(URL)):
                if time.monotonic() > deadline or any(
                    p.poll() is not None for p in children
                ):
                    raise RuntimeError(
                        "Preview could not start. See backend.log and frontend.log in "
                        + str(DATA)
                    )
                time.sleep(0.5)
            print(
                "\nASLI is ready: "
                + URL
                + "\nKeep this terminal open. Press Ctrl+C to stop both services.",
                flush=True,
            )
            while all(p.poll() is None for p in children):
                time.sleep(1)
            raise RuntimeError(
                "A preview service stopped. Reopen this launcher to restart both. Logs: "
                + str(DATA)
            )
        except KeyboardInterrupt:
            print("\nStopping preview. Local data is preserved.", flush=True)
        finally:
            for process in children:
                if process.poll() is None:
                    process.terminate()
            for process in children:
                try:
                    process.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    process.kill()
                    process.wait()


if __name__ == "__main__":
    try:
        main()
    except (RuntimeError, subprocess.CalledProcessError) as error:
        print(str(error), file=sys.stderr)
        sys.exit(1)
