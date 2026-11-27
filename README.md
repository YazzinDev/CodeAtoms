# Compiler Explorer

## Requirements

- Windows or Linux with GNU Make.
- Python 3.10 or later.
- JDK 21 or later.
- Node.js 22.12 or later in the 22.x line, Node.js 24.x, or Node.js 26 or later,
  with npm.
- A web browser.
- Internet access to download dependencies.

## Running the application

Run `make setup` from the repository root to install the frontend dependencies
and build the REST backend.

| Mode | Start | Stop | Frontend |
| --- | --- | --- | --- |
| REST | `make start-rest` or `make start` | `make stop-rest` or `make stop` | <http://127.0.0.1:5173> |
| Browser | `make start-browser` | `make stop-browser` | <http://127.0.0.1:5174> |

REST mode serves the API at <http://127.0.0.1:8080> with
[Swagger UI](http://127.0.0.1:8080/swagger-ui.html). Browser mode runs the
compiler through CheerpJ.

From `backend/`, run the Gradle task `restJar` for the REST backend or
`browserJar` for the browser compiler. Use `gradlew.bat` on Windows or
`sh ./gradlew` on Linux.

## Tests and formatting

Run `make backend-test` and `make frontend-test` to test each part. Run
`make format` to format frontend and backend files.

## Licenses

- [Project license](LICENSE)
- [Backend license files](docs/licenses/nand2tetris/)
- [Frontend dependency licenses](docs/licenses/dependencies.md)
