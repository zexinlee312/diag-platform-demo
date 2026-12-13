"""init portal module tables

Revision ID: 0001_init_portal
Revises:
Create Date: 2026-12-13 00:00:00
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0001_init_portal"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "portal_menus",
        sa.Column("id", sa.String(length=64), primary_key=True),
        sa.Column("parent_id", sa.String(length=64), nullable=True),
        sa.Column("type", sa.String(length=16), nullable=False, server_default="item"),
        sa.Column("title", sa.String(length=128), nullable=False),
        sa.Column("short_title", sa.String(length=32), nullable=True),
        sa.Column("subtitle", sa.String(length=256), nullable=True),
        sa.Column("icon", sa.String(length=256), nullable=True),
        sa.Column("badge", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("sort_order", sa.Integer(), nullable=False, server_default="100"),
        sa.Column("visible", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("default_expanded", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("required_roles", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("action", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("runtime", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_portal_menus_parent_id", "portal_menus", ["parent_id"])

    op.create_table(
        "portal_meta",
        sa.Column("key", sa.String(length=64), primary_key=True),
        sa.Column("value", sa.String(length=256), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )

    op.create_table(
        "portal_context_options",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("category", sa.String(length=32), nullable=False),
        sa.Column("value", sa.String(length=128), nullable=False),
        sa.Column("label", sa.String(length=128), nullable=False),
        sa.Column("sort_order", sa.Integer(), nullable=False, server_default="100"),
        sa.Column("enabled", sa.Boolean(), nullable=False, server_default=sa.text("true")),
    )
    op.create_index("ix_portal_context_options_category", "portal_context_options", ["category"])


def downgrade() -> None:
    op.drop_index("ix_portal_context_options_category", table_name="portal_context_options")
    op.drop_table("portal_context_options")
    op.drop_table("portal_meta")
    op.drop_index("ix_portal_menus_parent_id", table_name="portal_menus")
    op.drop_table("portal_menus")
