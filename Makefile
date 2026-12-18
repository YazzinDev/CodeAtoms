.DEFAULT_GOAL := start
.PHONY: setup start stop backend-test frontend-test format frontend-format backend-format
.PHONY: test-coverage backend-test-coverage frontend-test-coverage
.PHONY: start-rest stop-rest start-browser stop-browser
.PHONY: dist-browser frontend-benchmark frontend-accessibility backend-trace-evaluation

ifeq ($(OS),Windows_NT)
PYTHON ?= python
GRADLE_WRAPPER := $(PYTHON) -c "import subprocess, sys; sys.exit(subprocess.call(['gradlew.bat', *sys.argv[1:]]))"
else
PYTHON ?= python3
GRADLE_WRAPPER := sh ./gradlew
endif

setup:
	cd frontend && npm ci
	cd backend && $(GRADLE_WRAPPER) --no-daemon restJar --console=plain

start:
	$(PYTHON) scripts/dev.py start

start-rest: start

start-browser:
	$(PYTHON) scripts/dev.py start-browser

dist-browser:
	cd backend && $(GRADLE_WRAPPER) --no-daemon distBrowser --console=plain

stop:
	$(PYTHON) scripts/dev.py stop

stop-rest: stop

stop-browser:
	$(PYTHON) scripts/dev.py stop-browser

backend-test:
	cd backend && $(GRADLE_WRAPPER) --no-daemon test vmRuntimeTest hackRuntimeTest --console=plain

backend-trace-evaluation:
	cd backend && $(GRADLE_WRAPPER) --no-daemon traceEvaluationTest --console=plain

frontend-test:
	cd frontend && npm test

test-coverage: backend-test-coverage frontend-test-coverage
	@$(PYTHON) scripts/coverage_summary.py

backend-test-coverage:
	cd backend && $(GRADLE_WRAPPER) --no-daemon testCoverage --console=plain

frontend-test-coverage:
	cd frontend && npm run test:coverage

# Generate frontend/build/accessibility.md from the browser and interaction tests.
frontend-accessibility:
	cd frontend && npm run accessibility

# Measure fragment search and click-to-highlight times for all six Project 11 programs.
frontend-benchmark:
	cd backend && $(GRADLE_WRAPPER) --no-daemon restJar --console=plain
	cd frontend && npm run benchmark:project11

format:
	$(MAKE) -k frontend-format backend-format

frontend-format:
	cd frontend && npm run format

backend-format:
	cd backend && $(GRADLE_WRAPPER) --no-daemon spotlessApply --console=plain
