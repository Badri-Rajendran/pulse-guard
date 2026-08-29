FROM public.ecr.aws/docker/library/python:3.11-slim-bookworm

ENV DEBIAN_FRONTEND=noninteractive \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    NODE_MAJOR=20

# Toolchain. Everything the two auditor lanes need, baked once at build time.
RUN apt-get update && apt-get install -y --no-install-recommends \
      git curl ca-certificates jq ripgrep sqlite3 build-essential \
    && curl -fsSL https://deb.nodesource.com/setup_${NODE_MAJOR}.x | bash - \
    && apt-get install -y --no-install-recommends nodejs \
    && rm -rf /var/lib/apt/lists/*

# Python tooling shared by both lanes. Kept OUT of the app venv on purpose so a
# broken requirements.txt in the PR can never take down the auditor's own tools.
RUN pip install --no-cache-dir \
      virtualenv==20.26.3 \
      alembic==1.13.2 \
      sqlalchemy==2.0.31 \
      pytest==8.2.2 \
      requests==2.32.3

# Warm the npm cache with the frontend's baseline deps so `npm ci` in a session
# is a cache hit rather than a cold network pull.
WORKDIR /opt/npmwarm
COPY warm-package.json package.json
RUN npm install --no-audit --no-fund || true

WORKDIR /workspace

# Sanity: these must all resolve at build time or the blueprint is broken.
RUN python -V && node -v && npm -v && sqlite3 --version && git --version
