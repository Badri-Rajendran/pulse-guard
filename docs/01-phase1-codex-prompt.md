# Phase 1: one prompt, one Codex run

Do NOT hand-build this. Launch a Codex session in a Runloop devbox on the empty
`pulse` repo and paste the prompt below verbatim. Target 30-40 minutes. The app
is a prop - its only job is to be a realistic thing that a dependency bump and a
migration can plausibly break.

Keep it deliberately small. Every extra endpoint is another thing that can fail
on stage for a reason unrelated to your actual project.

---

## Prompt

> Build a minimal social app called Pulse in this repository. Keep it small and
> boring - no auth, no pagination, no styling framework, no Docker.
>
> **Backend** - `backend/`, Flask + SQLAlchemy 2.x + Alembic, SQLite at
> `backend/pulse.db`.
>
> Models (`backend/app/models.py`):
> - `User`: id, username (unique), created_at
> - `Post`: id, author_id FK users.id, text, created_at
> - `Comment`: id, post_id FK posts.id, author_id FK users.id, **body**, created_at
>
> Routes (`backend/app/routes.py`), all JSON:
> - `GET  /api/health` -> `{"status":"ok"}`
> - `GET  /api/users`, `POST /api/users`
> - `GET  /api/posts` -> posts newest first, each with author username and comment count
> - `POST /api/posts`
> - `GET  /api/posts/<id>/comments` -> must select `Comment.body` explicitly
> - `POST /api/posts/<id>/comments`
>
> Add `backend/app/util/links.py` with a `permalink(post_id, title)` helper that
> imports `from werkzeug.urls import url_quote` and uses it to build
> `/p/<id>/<slug>`. Call it from `GET /api/posts` so it is on the import path of
> the running app. This is intentional.
>
> Alembic: initialise in `backend/migrations/`, set `render_as_batch=True` in
> `env.py`, and generate one initial revision `0001_initial` creating all three
> tables.
>
> `backend/seed.py`: create 3 users, 5 posts, 8 comments with real text. Must be
> idempotent - safe to run twice.
>
> **Tests** - `backend/tests/test_api.py`, pytest, at least 8 tests covering:
> health, create+list user, create+list post, create+list comment, a test that
> asserts a comment's `body` round-trips, and a test that imports
> `app.util.links` and asserts `permalink` output.
>
> **Frontend** - `frontend/`, Vite + React 18, JavaScript not TypeScript. Three
> components: PostList, PostComposer, CommentThread. Talk to the backend at
> `/api` via a Vite dev proxy to port 5000. Plain CSS, one file. `npm run build`
> must succeed.
>
> **Root**: `Makefile` with `make install`, `make migrate`, `make seed`,
> `make test`, `make run`. A `README.md` with those five commands and nothing else.
>
> Pin every Python dependency to an exact version in `backend/requirements.txt`,
> including `werkzeug==2.3.7`.
>
> When done: run the migration, seed, run the full test suite, and run
> `npm run build`. All must pass. Report the results.

---

## Acceptance gate before you move to Phase 2

    make install && make migrate && make seed && make test && (cd frontend && npm run build)

Everything green, committed to `main`, pushed. Then and only then, Phase 2.
