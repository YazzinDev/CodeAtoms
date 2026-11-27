# Requirements

## Local development

- Windows or Linux with GNU Make.
- Python 3.10 or later, available as `python` on Windows or `python3` on Linux.
  The launcher uses only the Python standard library. Override the command with
  `make PYTHON=<command> start` or `make PYTHON=<command> stop` if needed.
- JDK 21 or later, available to Gradle through `JAVA_HOME` or `PATH`.
- Node.js 22.12 or later in the 22.x or 24.x release lines, or Node.js 26 or
  later, and npm. These versions satisfy the frontend test and build tools.
- A web browser. REST mode uses local TCP ports 5173 and 8080. Browser mode uses port 5174.
- Internet access for the initial download of npm packages, the Gradle 9.8.1
  distribution and backend dependencies. Gradle is supplied by the wrapper.

Install the project dependencies and build the backend from the repository root:

```sh
make setup
```

This uses `npm ci` and the Gradle wrapper's `restJar` task. The exact frontend dependency versions
are recorded in `frontend/package-lock.json`; backend dependencies are declared
in `backend/build.gradle`.

A fresh checkout can also start directly with `make start`, which installs missing
frontend dependencies.

`make start-rest` builds and starts `backend/build/libs/compiler-rest.jar` and prints the explorer URL <http://127.0.0.1:5173>.
`make start-browser` prints <http://127.0.0.1:5174>. Open that URL in a browser to run the compiler
with CheerpJ. The browser downloads the Java runtime from the CheerpJ CDN.
The matching stop commands are `make stop-rest` and `make stop-browser`.

## GitHub Pages

Install the frontend dependencies with `npm ci` in `frontend/`, then run
`make dist-browser` from the repository root. The target regenerates `docs/`
with the browser build, compiler JAR, worker, license files, and `.nojekyll`.
The directory is reserved for the generated site.

To preview `docs/` locally, use a static HTTP server that supports byte-range
requests. CheerpJ uses these requests to read the compiler JAR.

Commit the generated `docs/` directory. In the repository's GitHub Pages
settings, use **Deploy from a branch** and select `main` and `/docs`.
