#!/usr/bin/env bash
# Build-time install. Cached into the blueprint image.
set -euxo pipefail
cd "$(dirname "$0")/.."

python -m virtualenv .venv
.venv/bin/pip install --no-cache-dir -r backend/requirements.txt

cd frontend
npm ci --no-audit --no-fund
