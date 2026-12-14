"""add workspace_handoffs table

Revision ID: 0002_workspace_handoffs
Revises: 0001_init_portal
Create Date: 2026-12-14 02:40:00
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0002_workspace_handoffs"
down_revision: Union[str, None] = "0001_init_portal"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "workspace_handoffs",
        sa.Column("id", sa.String(length=32), primary_key=True),
        sa.Column("source_tool_id", sa.String(length=64), nullable=False),
        sa.Column("target_tool_id", sa.String(length=64), nullable=False),
        sa.Column("file_id", sa.String(length=128), nullable=False),
        sa.Column("file_name", sa.String(length=256), nullable=True),
        sa.Column("summary", sa.Text(), nullable=True),
        sa.Column("payload", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("created_by", sa.String(length=64), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_workspace_handoffs_source_tool_id", "workspace_handoffs", ["source_tool_id"])
    op.create_index("ix_workspace_handoffs_target_tool_id", "workspace_handoffs", ["target_tool_id"])
    op.create_index("ix_workspace_handoffs_file_id", "workspace_handoffs", ["file_id"])
    op.create_index("ix_workspace_handoffs_created_by", "workspace_handoffs", ["created_by"])
    op.create_index("ix_workspace_handoffs_expires_at", "workspace_handoffs", ["expires_at"])


def downgrade() -> None:
    op.drop_index("ix_workspace_handoffs_expires_at", table_name="workspace_handoffs")
    op.drop_index("ix_workspace_handoffs_created_by", table_name="workspace_handoffs")
    op.drop_index("ix_workspace_handoffs_file_id", table_name="workspace_handoffs")
    op.drop_index("ix_workspace_handoffs_target_tool_id", table_name="workspace_handoffs")
    op.drop_index("ix_workspace_handoffs_source_tool_id", table_name="workspace_handoffs")
    op.drop_table("workspace_handoffs")
