# Compiler Explorer

## Setup and start

Install the prerequisites in [requirements.md](requirements.md), then run these
commands in this directory on Windows or Linux:

```sh
make setup
make start
make stop
```

`make setup` installs the locked frontend dependencies and builds the backend
with the Gradle wrapper, downloading the project dependencies as needed. Run it
after cloning or when dependencies change.

## Running the application

`make start` starts Spring and Vite in the background, waits until both respond,
and prints the frontend and API documentation URLs. A repeated start reuses the
running services. `make stop` stops their process trees, including npm, Gradle
and Java children. It leaves servers started outside this Makefile untouched.

- Frontend: <http://127.0.0.1:5173>
- Backend: <http://127.0.0.1:8080>
- Swagger UI: <http://127.0.0.1:8080/swagger-ui.html>
- Logs and process records: `.run/`.

## Tests and formatting

Run `make backend-test` and `make frontend-test` to test each part. Run `make format`
to format frontend and backend files. The backend test
task excludes the separate VM and Hack runtime tests.
