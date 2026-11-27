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

GRADLE_WRAPPER = [str(COMPILER_DIRECTORY / "backend" / "gradlew.bat")] if IS_WINDOWS else ["sh", "./gradlew"]
NPM_COMMAND = "npm.cmd" if IS_WINDOWS else "npm"
JAVA_COMMAND = str(Path(os.environ["JAVA_HOME"]) / "bin" / "java") if os.getenv("JAVA_HOME") else "java"
BACKEND_SERVICE = {
    "name": "backend",
    "command": [JAVA_COMMAND, "-jar", "build/libs/compiler-rest.jar"],
    "port": 8080,
    "url": "http://127.0.0.1:8080/v3/api-docs",
}


def frontend_service(browser_mode: bool) -> dict:
    """Describe the Vite command and readiness URL for the selected compiler transport."""
    port = 5174 if browser_mode else 5173
    command = [NPM_COMMAND, "run", "dev", "--", "--host", "127.0.0.1", "--port", str(port), "--strictPort"]
    if browser_mode:
        command.extend(["--mode", "browser"])
    return {
        "name": "frontend",
        "command": command,
        "port": port,
        "url": f"http://127.0.0.1:{port}/" + ("compiler-browser.jar" if browser_mode else ""),
    }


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


def stop_services(process_file: Path) -> None:
    """Stop the process trees recorded by the previous start command."""
    if not process_file.exists():
        return

    saved_services = json.loads(process_file.read_text(encoding="utf-8-sig"))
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

    process_file.unlink(missing_ok=True)


def service_is_ready(url: str) -> bool:
    """Check readiness through the service's HTTP endpoint."""
    try:
        with urllib.request.urlopen(url, timeout=2) as response:
            # Vite serves index.html for a missing browser distribution.
            if url.endswith(".jar"):
                return response.read(4) == b"PK\x03\x04"
            return response.status == 200
    except (OSError, urllib.error.URLError):
        return False


def port_is_available(port: int) -> bool:
    """Return whether the requested loopback port has no listener."""
    with socket.socket() as probe:
        probe.settimeout(0.25)
        return probe.connect_ex(("127.0.0.1", port)) != 0


def save_started_services(process_file: Path, started_services: list[dict[str, object]]) -> None:
    """Persist process IDs so a later stop command can find each service."""
    process_file.write_text(json.dumps(started_services, indent=2), encoding="utf-8")


def show_urls(browser_mode: bool, runtime_directory: Path) -> None:
    """Print the local app endpoints and the stop command."""
    print()
    if browser_mode:
        print("Compiler Explorer (browser backend): http://127.0.0.1:5174")
    else:
        print("Compiler Explorer: http://127.0.0.1:5173")
        print("Spring backend:    http://127.0.0.1:8080")
        print("API documentation: http://127.0.0.1:8080/swagger-ui.html")
    print(f"Logs:              {runtime_directory}")
    print("Stop with:         make stop-browser" if browser_mode else "Stop with:         make stop-rest")


def services_are_running(services: list[dict], process_file: Path) -> bool:
    """Check both the recorded processes and the endpoints for the selected mode."""
    if not process_file.exists():
        return False
    saved_services = json.loads(process_file.read_text(encoding="utf-8-sig"))
    running_count = sum(saved_service_is_running(service) for service in saved_services)
    return running_count == len(services) and all(service_is_ready(service["url"]) for service in services)


def prepare_services(services: list[dict], browser_mode: bool) -> None:
    """Check the service ports and prepare the build artifacts before launching a process."""
    for service in services:
        if not port_is_available(service["port"]):
            raise RuntimeError(
                f"Port {service['port']} is already in use. Stop that server before starting the explorer."
            )

    frontend_directory = COMPILER_DIRECTORY / "frontend"
    if not (frontend_directory / "node_modules").is_dir():
        subprocess.run([NPM_COMMAND, "ci"], cwd=frontend_directory, check=True)

    gradle_task = "stageBrowserBackend" if browser_mode else "restJar"
    subprocess.run(
        [*GRADLE_WRAPPER, gradle_task, "--console=plain"],
        cwd=COMPILER_DIRECTORY / "backend",
        check=True,
    )


def launch_service(service: dict, runtime_directory: Path) -> dict[str, object]:
    """Start one service with its own logs and return the record used by the stop command."""
    service_name = service["name"]
    print(f"Starting {service_name}...")
    output_path = runtime_directory / f"{service_name}.log"
    error_path = runtime_directory / f"{service_name}.error.log"
    creation_flags = subprocess.CREATE_NEW_PROCESS_GROUP | subprocess.CREATE_NO_WINDOW if IS_WINDOWS else 0
    with output_path.open("w", encoding="utf-8") as output_log, error_path.open("w", encoding="utf-8") as error_log:
        service_process = subprocess.Popen(
            service["command"],
            cwd=COMPILER_DIRECTORY / service_name,
            stdout=output_log,
            stderr=error_log,
            creationflags=creation_flags,
            start_new_session=not IS_WINDOWS,
        )
    return {"name": service_name, "process_id": service_process.pid}


def wait_for_services(services: list[dict], started_services: list[dict], runtime_directory: Path) -> None:
    """Wait for each endpoint while checking that its process is still running."""
    startup_deadline = time.monotonic() + 600
    pending_services = services
    while pending_services:
        if any(not process_is_running(service["process_id"]) for service in started_services):
            raise RuntimeError(f"A service exited during startup. See logs in {runtime_directory}.")
        pending_services = [service for service in pending_services if not service_is_ready(service["url"])]
        if time.monotonic() > startup_deadline:
            raise RuntimeError(f"Startup timed out. See logs in {runtime_directory}.")
        if pending_services:
            time.sleep(0.5)


def start_services(browser_mode: bool, process_file: Path) -> None:
    """Launch the selected services, wait for readiness and stop partial starts."""
    services = [frontend_service(browser_mode)]
    if not browser_mode:
        services.insert(0, BACKEND_SERVICE)

    runtime_directory = process_file.parent
    if services_are_running(services, process_file):
        print("Compiler Explorer is already started.")
        show_urls(browser_mode, runtime_directory)
        return

    stop_services(process_file)
    prepare_services(services, browser_mode)
    runtime_directory.mkdir(parents=True, exist_ok=True)
    started_services: list[dict[str, object]] = []
    try:
        for service in services:
            started_services.append(launch_service(service, runtime_directory))
            save_started_services(process_file, started_services)
        wait_for_services(services, started_services, runtime_directory)
    except Exception:
        stop_services(process_file)
        raise

    print("Compiler Explorer is ready.")
    show_urls(browser_mode, runtime_directory)


def main() -> int:
    """Run the requested local development action."""
    if len(sys.argv) != 2 or sys.argv[1] not in {"start", "stop", "start-browser", "stop-browser"}:
        print("Usage: python scripts/dev.py start|stop|start-browser|stop-browser", file=sys.stderr)
        return 2
    try:
        browser_mode = sys.argv[1].endswith("-browser")
        runtime_directory = RUNTIME_DIRECTORY / "browser" if browser_mode else RUNTIME_DIRECTORY
        process_file = runtime_directory / "processes.json"
        if sys.argv[1].startswith("stop"):
            stop_services(process_file)
            print("Compiler Explorer stopped.")
        else:
            start_services(browser_mode, process_file)
    except (OSError, RuntimeError, subprocess.CalledProcessError) as error:
        print(str(error), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
