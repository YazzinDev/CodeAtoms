.DEFAULT_GOAL := start
.PHONY: setup start stop backend-test frontend-test format frontend-format backend-format

export NAND2TETRIS_TOOLS

ifeq ($(OS),Windows_NT)
PYTHON ?= python
GRADLE_WRAPPER := $(PYTHON) -c "import subprocess, sys; sys.exit(subprocess.call(['gradlew.bat', *sys.argv[1:]]))"
else
PYTHON ?= python3
GRADLE_WRAPPER := sh ./gradlew
endif

setup:
	cd frontend && npm ci
	cd backend && $(GRADLE_WRAPPER) --no-daemon bootJar --console=plain

start:
	$(PYTHON) scripts/dev.py start

stop:
	$(PYTHON) scripts/dev.py stop

backend-test:
	cd backend && $(GRADLE_WRAPPER) --no-daemon test vmRuntimeTest hackRuntimeTest --console=plain

frontend-test:
	cd frontend && npm test

format:
	$(MAKE) -k frontend-format backend-format

frontend-format:
	cd frontend && npm run format

backend-format:
	cd backend && $(GRADLE_WRAPPER) --no-daemon spotlessApply --console=plain
