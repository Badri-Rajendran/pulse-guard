PYTHON := python3
VENV := .venv
PIP := $(VENV)/bin/pip
PYTEST := $(VENV)/bin/pytest
ALEMBIC := $(VENV)/bin/alembic

.PHONY: install migrate seed test run

install:
	$(PYTHON) -m venv $(VENV)
	$(PIP) install -r backend/requirements.txt
	cd frontend && npm install

migrate:
	cd backend && ../$(ALEMBIC) upgrade head

seed:
	cd backend && ../$(VENV)/bin/python seed.py

test:
	cd backend && ../$(PYTEST) -q

run:
	cd backend && ../$(VENV)/bin/flask --app app run --port 5000
