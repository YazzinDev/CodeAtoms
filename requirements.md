# Requirements

## Local development

- Windows or Linux with GNU Make.
- Python 3.10 or later, available as `python` on Windows or `python3` on Linux.
  The launcher uses only the Python standard library. Override the command with
  `make PYTHON=<command> start` or `make PYTHON=<command> stop` if needed.
- JDK 21 or later, available to Gradle through `JAVA_HOME` or `PATH`.
- Node.js 22.12 or later in the 22.x or 24.x release lines, or Node.js 26 or
  later, and npm. These versions satisfy the frontend test and build tools.
- A web browser and free local TCP ports 5173 and 8080.
- Internet access for the initial download of npm packages, the Gradle 9.8.1
  distribution and backend dependencies. Gradle is supplied by the wrapper.

Install the project dependencies and build the backend from the repository root:

```sh
make setup
```

This uses `npm ci` and the Gradle wrapper's `bootJar` task. The exact frontend dependency versions
are recorded in `frontend/package-lock.json`; backend dependencies are declared
in `backend/build.gradle`.

Then run `make start` and open <http://127.0.0.1:5173>. Use `make stop` to stop
the managed processes. See [README.md](README.md) for the service URLs and logs.
