# Blueprint: pulse-ci

Reflex → Blueprints → New Blueprint → **Start from scratch**.

| Field | Value |
|---|---|
| Name | `pulse-ci` |
| Dockerfile | contents of `Dockerfile` in this folder |
| Repository | `Badri-Rajendran/pulse-guard` |
| Install command | `bash blueprint/install.sh` |
| Devbox size | **Medium** (Runloop trial cap) |
| User mode | standard sandbox user |
| Auto-suspend | 10 minutes |

`warm-package.json` must sit next to the Dockerfile in the build context.

## Why the install command matters

The install command runs **at build time and is cached into the image**. That is
the single biggest lever on demo speed: a session launched from this blueprint
starts with the venv built, pip wheels resolved, and node_modules present, so
the agent's first useful command runs in seconds instead of minutes.

## Verify after build

Launch one throwaway session on the blueprint and run:

    cd /workspace/pulse-guard && ls .venv && ls frontend/node_modules | head && \
      .venv/bin/pytest -q && alembic --version

All four must pass before you wire the automation. If they do not, fix the
blueprint now - every later failure will look like an agent failure and you will
waste demo time debugging the wrong layer.
