"""Start and stop the compiler's local frontend and backend."""

from __future__ import annotations

import json
import os
import signal
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path


COMPILER_DIRECTORY = Path(__file__).resolve().parent.parent
RUNTIME_DIRECTORY = COMPILER_DIRECTORY / ".run"
PROCESS_FILE = RUNTIME_DIRECTORY / "processes.json"
IS_WINDOWS = os.name == "nt"
if IS_WINDOWS:
    import ctypes
    from ctypes import wintypes

    PROCESS_QUERY_LIMITED_INFORMATION = 0x1000
    STILL_ACTIVE = 259
    kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
    kernel32.OpenProcess.argtypes = (wintypes.DWORD, wintypes.BOOL, wintypes.DWORD)
    kernel32.OpenProcess.restype = wintypes.HANDLE
    kernel32.GetExitCodeProcess.argtypes = (wintypes.HANDLE, ctypes.POINTER(wintypes.DWORD))
    kernel32.GetExitCodeProcess.restype = wintypes.BOOL
    kernel32.CloseHandle.argtypes = (wintypes.HANDLE,)
    kernel32.CloseHandle.restype = wintypes.BOOL

GRADLE_WRAPPER = "gradlew.bat" if IS_WINDOWS else "sh ./gradlew"
NPM_COMMAND = "npm.cmd" if IS_WINDOWS else "npm"
SERVICES = (
    {
        "name": "backend",
        "command": f"{GRADLE_WRAPPER} --no-daemon bootRun --console=plain",
        "port": 8080,
        "url": "http://127.0.0.1:8080/v3/api-docs",
    },
    {
        "name": "frontend",
        "command": f"{NPM_COMMAND} run dev -- --host 127.0.0.1 --port 5173 --strictPort",
        "port": 5173,
        "url": "http://127.0.0.1:5173",
    },
)


def process_is_running(process_id: int) -> bool:
    """Return whether a process ID currently exists on this host."""
    if process_id <= 0:
        return False
    if IS_WINDOWS:
        process_handle = kernel32.OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, False, process_id)
        if not process_handle:
            return False
        try:
            exit_code = wintypes.DWORD()
            return bool(kernel32.GetExitCodeProcess(process_handle, ctypes.byref(exit_code))) and (
                exit_code.value == STILL_ACTIVE
            )
        finally:
            kernel32.CloseHandle(process_handle)
    try:
        os.kill(process_id, 0)
    except (OSError, ValueError):
        return False
    return True


def saved_service_process_id(saved_service: dict[str, object]) -> int:
    """Accept process IDs recorded by the current and previous launcher."""
    if "process_id" in saved_service:
        return int(saved_service["process_id"])
    return int(saved_service["ProcessId"])


def saved_service_is_running(saved_service: dict[str, object]) -> bool:
    """Check legacy Windows start times before acting on a potentially reused process ID."""
    process_id = saved_service_process_id(saved_service)
    if not process_is_running(process_id):
        return False
    if not IS_WINDOWS or "StartTicks" not in saved_service:
        return True

    command = f"(Get-Process -Id {process_id} -ErrorAction Stop).StartTime.ToUniversalTime().Ticks"
    result = subprocess.run(
        ["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", command],
        capture_output=True,
        text=True,
        check=False,
    )
    if result.returncode != 0:
        if not process_is_running(process_id):
            return False
        raise RuntimeError(f"Could not verify the start time of process {process_id}.")
    return result.stdout.strip() == str(saved_service["StartTicks"])


def stop_services() -> None:
    """Stop the process trees recorded by the previous start command."""
    if not PROCESS_FILE.exists():
        return

    saved_services = json.loads(PROCESS_FILE.read_text(encoding="utf-8-sig"))
    for saved_service in saved_services:
        process_id = saved_service_process_id(saved_service)
        if not saved_service_is_running(saved_service):
            continue
        if IS_WINDOWS:
            subprocess.run(
                ["taskkill.exe", "/PID", str(process_id), "/T", "/F"],
                check=True,
                stdout=subprocess.DEVNULL,
            )
        else:
            try:
                os.killpg(process_id, signal.SIGTERM)
            except ProcessLookupError:
                continue

    PROCESS_FILE.unlink(missing_ok=True)


def service_is_ready(url: str) -> bool:
    """Check readiness through the service's HTTP endpoint."""
    try:
        with urllib.request.urlopen(url, timeout=2) as response:
            return response.status == 200
    except (OSError, urllib.error.URLError):
        return False


def port_is_available(port: int) -> bool:
    """Return whether the requested loopback port has no listener."""
    with socket.socket() as listener:
        try:
            listener.bind(("127.0.0.1", port))
        except OSError:
            return False
    return True


def save_started_services(started_services: list[dict[str, object]]) -> None:
    """Persist process IDs so a later stop command can find each service."""
    PROCESS_FILE.write_text(json.dumps(started_services, indent=2), encoding="utf-8")


def show_urls() -> None:
    """Print the local app endpoints and the stop command."""
    print()
    print("Compiler Explorer: http://127.0.0.1:5173")
    print("Spring backend:    http://127.0.0.1:8080")
    print("API documentation: http://127.0.0.1:8080/swagger-ui.html")
    print(f"Logs:              {RUNTIME_DIRECTORY}")
    print("Stop with:         make stop")


def start_services() -> None:
    """Launch both services, wait for readiness, and stop partial starts."""
    if PROCESS_FILE.exists():
        saved_services = json.loads(PROCESS_FILE.read_text(encoding="utf-8-sig"))
        running_services = [
            service
            for service in saved_services
            if saved_service_is_running(service)
        ]
        if len(running_services) == len(SERVICES):
            print("Frontend and backend are already started.")
            show_urls()
            return
        stop_services()

    for service in SERVICES:
        if not port_is_available(service["port"]):
            raise RuntimeError(
                f"Port {service['port']} is already in use. Stop that server before running make start."
            )

    if not (COMPILER_DIRECTORY / "frontend" / "node_modules").is_dir():
        subprocess.run([NPM_COMMAND, "ci"], cwd=COMPILER_DIRECTORY / "frontend", check=True)

    RUNTIME_DIRECTORY.mkdir(parents=True, exist_ok=True)
    started_services: list[dict[str, object]] = []
    log_files = []
    try:
        for service in SERVICES:
            print(f"Starting {service['name']}...")
            output_log = (RUNTIME_DIRECTORY / f"{service['name']}.log").open("w", encoding="utf-8")
            error_log = (RUNTIME_DIRECTORY / f"{service['name']}.error.log").open(
                "w", encoding="utf-8"
            )
            log_files.extend((output_log, error_log))
            service_process = subprocess.Popen(
                service["command"],
                cwd=COMPILER_DIRECTORY / service["name"],
                shell=True,
                stdout=output_log,
                stderr=error_log,
                creationflags=subprocess.CREATE_NEW_PROCESS_GROUP if IS_WINDOWS else 0,
                start_new_session=not IS_WINDOWS,
            )
            started_services.append(
                {"name": service["name"], "process_id": service_process.pid}
            )
            save_started_services(started_services)

        # A fresh checkout downloads Gradle and Maven dependencies before Spring starts.
        startup_deadline = time.monotonic() + 600
        pending_services = list(SERVICES)
        while pending_services:
            exited_services = [
                service
                for service in started_services
                if not process_is_running(service["process_id"])
            ]
            if exited_services:
                raise RuntimeError(f"A service exited during startup. See logs in {RUNTIME_DIRECTORY}.")
            pending_services = [
                service for service in pending_services if not service_is_ready(service["url"])
            ]
            if time.monotonic() > startup_deadline:
                raise RuntimeError(f"Startup timed out. See logs in {RUNTIME_DIRECTORY}.")
            if pending_services:
                time.sleep(0.5)

        print("Frontend and backend are ready.")
        show_urls()
    except Exception:
        stop_services()
        raise
    finally:
        for log_file in log_files:
            log_file.close()


def main() -> int:
    """Run the requested local development action."""
    if len(sys.argv) != 2 or sys.argv[1] not in {"start", "stop"}:
        print("Usage: python scripts/dev.py start|stop", file=sys.stderr)
        return 2
    try:
        if sys.argv[1] == "stop":
            stop_services()
            print("Frontend and backend stopped.")
        else:
            start_services()
    except (OSError, RuntimeError, subprocess.CalledProcessError) as error:
        print(str(error), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
