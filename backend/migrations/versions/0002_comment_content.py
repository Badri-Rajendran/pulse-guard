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
