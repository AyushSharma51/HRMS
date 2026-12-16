"""add notices table

Revision ID: b7c41d2e9f10
Revises: a696fce6ba4a
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


# Identifiers Alembic uses to place this file after the current head
revision: str = "b7c41d2e9f10"
down_revision: Union[str, Sequence[str], None] = "a696fce6ba4a"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Create only the notices table; no other table is touched
    op.create_table(
        "notices",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("category", sa.String(30), nullable=False),
        sa.Column("attachment_url", sa.String(500), nullable=True),
        sa.Column("company_id", sa.Integer(), sa.ForeignKey("companies.id"), nullable=False),
        sa.Column("audience_type", sa.String(20), nullable=False),
        sa.Column("employee_id", sa.Integer(), sa.ForeignKey("employees.id"), nullable=True),
        sa.Column("scheduled_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("is_important", sa.Boolean(), nullable=False),
        sa.Column("is_pinned", sa.Boolean(), nullable=False),
        sa.Column("is_deleted", sa.Boolean(), nullable=False),
        sa.Column("created_by", sa.Integer(), sa.ForeignKey("employees.id"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )

    # Indexes matching the ones declared on the Notice model
    op.create_index("ix_notices_id", "notices", ["id"])
    op.create_index("ix_notices_company_id", "notices", ["company_id"])
    op.create_index("ix_notices_employee_id", "notices", ["employee_id"])


def downgrade() -> None:
    # Undo: dropping the table also drops its indexes
    op.drop_table("notices")