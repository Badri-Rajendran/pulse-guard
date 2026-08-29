# The demo PR: two real breakages, no mocking

Branch: `feat/comment-content-rename`

The story you tell on stage: *a developer renamed a column and bumped a
dependency in the same PR, and neither is obviously wrong by reading the diff.*

Both breaks are genuine. Nothing is simulated - the dependency break really is
an `ImportError` at app startup, and the migration break really is an
`OperationalError` from SQLite.

---

## Break 1 - dependency lane

In `backend/requirements.txt`:

    -werkzeug==2.3.7
    +werkzeug==3.0.3

Nothing else changes. `werkzeug.urls.url_quote` was removed in Werkzeug 3.0, and
`backend/app/util/links.py` imports it at module scope, so the app dies on
import - which means every single test errors during collection, not one assert
failure. That is a loud, unmistakable, thirty-line traceback on the demo screen.

**Why this one:** it fails at import time, so detection takes seconds not
minutes. It is also a real migration that real teams hit, which makes the demo
credible to Runloop engineers who have debugged it themselves.

**Expected fix:** replace with `from urllib.parse import quote` and adjust the
call. The agent should reach this by reading the Werkzeug 3.0 changelog, not by
pinning back to 2.3.7. Say this in the persona prompt - pinning back is the lazy
fix and it looks bad on stage.

**Optional second break** if you have spare time (you will not): bump a
`package.json` dep that breaks `npm run build`. Skip unless the deps lane is
green and you have 45 minutes left.

---

## Break 2 - migration lane

New file `backend/migrations/versions/0002_comment_content.py`:

    def upgrade():
        with op.batch_alter_table("comments") as batch:
            batch.add_column(sa.Column("content", sa.Text(), nullable=True))
        op.execute("UPDATE comments SET content = body")
        with op.batch_alter_table("comments") as batch:
            batch.alter_column("content", nullable=False)
            batch.drop_column("body")

    def downgrade():
        with op.batch_alter_table("comments") as batch:
            batch.add_column(sa.Column("body", sa.Text(), nullable=True))
        op.execute("UPDATE comments SET body = content")
        with op.batch_alter_table("comments") as batch:
            batch.drop_column("content")

**The trap:** the migration itself is correct and applies cleanly. It even
backfills the data properly. Nothing in the migration file is wrong.

What is wrong is that `backend/app/models.py` still declares `body`, and
`GET /api/posts/<id>/comments` still selects it. The PR author changed the
schema and forgot the code. So:

- the migration succeeds
- the app starts
- and the endpoint returns `OperationalError: no such column: comments.body`

**This is the single best moment in your demo.** A migration that passes on its
own is exactly the class of bug that CI misses and that only an agent with a
live database and a running app can catch. Make sure your dbsafe persona
verifies dynamically, not just statically - a static diff reader would call this
migration clean.

**Expected fix:** rename `body` to `content` in the model and in the route, plus
the test that asserts the round-trip. Three files.

---

## Seeding it

Use the committed helper from `main` to create or reset the demo branch without
committing the breaking changes to `main`:

    scripts/seed-demo-pr.sh

The script resets `feat/comment-content-rename` from `main`, applies both
documented changes, and commits them on that branch:

    git switch -C feat/comment-content-rename main
    # apply both changes above
    git commit -m "Rename comment body to content, bump werkzeug"
    git push -u origin feat/comment-content-rename
    gh pr create --draft --title "Rename comment body to content" \
      --body "Renames comments.body to comments.content and picks up werkzeug 3."

Open it as a **draft**. Converting draft to ready is what fires
`ready_for_review`, and it is the cleanest possible on-stage gesture: one click,
then everything happens.

**Reset between runs** - practise this until it is muscle memory:

    git push origin --delete feat/comment-content-rename
    gh pr close <n>
    # re-run the seed script, re-open as draft
