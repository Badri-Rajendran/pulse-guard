#!/usr/bin/env bash
set -Eeuo pipefail

BRANCH="${BRANCH:-feat/comment-content-rename}"
BASE_BRANCH="${BASE_BRANCH:-main}"
COMMIT_MESSAGE="${COMMIT_MESSAGE:-Rename comment body to content, bump werkzeug}"

die() {
  printf 'error: %s\n' "$*" >&2
  exit 1
}

require_clean_worktree() {
  if [ -n "$(git status --porcelain --untracked-files=all)" ]; then
    git status --short
    die "worktree is not clean; commit, stash, or remove local changes before seeding the demo branch"
  fi
}

replace_werkzeug_pin() {
  local requirements_file="$1"
  local tmp_file

  tmp_file="$(mktemp)"
  awk '
    BEGIN { replaced = 0 }
    $0 == "Werkzeug==2.3.7" {
      print "Werkzeug==3.0.3"
      replaced = 1
      next
    }
    $0 == "Werkzeug==3.0.3" {
      print
      replaced = 1
      next
    }
    { print }
    END {
      if (replaced != 1) {
        exit 42
      }
    }
  ' "$requirements_file" > "$tmp_file" || {
    rm -f "$tmp_file"
    die "expected to find Werkzeug==2.3.7 in $requirements_file"
  }

  mv "$tmp_file" "$requirements_file"
}

write_comment_content_migration() {
  local migration_file="$1"

  mkdir -p "$(dirname "$migration_file")"
  cat > "$migration_file" <<'PY'
"""rename comment body to content

Revision ID: 0002_comment_content
Revises: 0001_initial
Create Date: 2026-08-29 00:00:00.000000
"""
from alembic import op
import sqlalchemy as sa

revision = "0002_comment_content"
down_revision = "0001_initial"
branch_labels = None
depends_on = None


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
PY
}

main() {
  command -v git >/dev/null 2>&1 || die "git is required"

  local repo_root
  repo_root="$(git rev-parse --show-toplevel 2>/dev/null)" || die "run this script inside the pulse-guard git repository"
  cd "$repo_root"

  git rev-parse --verify "$BASE_BRANCH^{commit}" >/dev/null 2>&1 || die "base branch '$BASE_BRANCH' does not exist locally"
  [ -f backend/requirements.txt ] || die "backend/requirements.txt is missing"
  [ -f backend/migrations/versions/0001_initial.py ] || die "backend/migrations/versions/0001_initial.py is missing"

  require_clean_worktree

  printf 'Resetting %s from %s...\n' "$BRANCH" "$BASE_BRANCH"
  git switch -C "$BRANCH" "$BASE_BRANCH"

  replace_werkzeug_pin backend/requirements.txt
  write_comment_content_migration backend/migrations/versions/0002_comment_content.py

  git add backend/requirements.txt backend/migrations/versions/0002_comment_content.py

  if git diff --cached --quiet; then
    die "no demo changes were staged"
  fi

  git commit -m "$COMMIT_MESSAGE"

  cat <<MSG

Seeded demo branch: $BRANCH

Next manual GitHub steps:
  git push -u origin $BRANCH
  gh pr create --draft --title "Rename comment body to content" --body "Renames comments.body to comments.content and picks up werkzeug 3."

If gh is unavailable, push the branch and open a draft PR in GitHub with:
  title: Rename comment body to content
  body:  Renames comments.body to comments.content and picks up werkzeug 3.

For a live demo, keep the PR as draft until showtime. Converting it to ready for
review is the single action that should trigger the Reflex ready_for_review flow.
MSG
}

main "$@"
