"""add totp fields and backup codes

Revision ID: d8991e746c8d
Revises: c7785d7b0ac5
Create Date: 2026-12-24 15:26:49.048376

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'd8991e746c8d'
down_revision: Union[str, Sequence[str], None] = 'c7785d7b0ac5'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # TOTP fields on users
    op.add_column(
        "users",
        sa.Column("totp_secret", sa.String(length=255), nullable=True),
    )
    op.add_column(
        "users",
        sa.Column(
            "totp_enabled",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
    )
    op.add_column(
        "users",
        sa.Column(
            "totp_last_used_counter",
            sa.Integer(),
            nullable=True,
        ),
    )

    # One-time backup codes (hashed)
    op.create_table(
        "user_backup_codes",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("code_hash", sa.String(length=255), nullable=False),
        sa.Column("used_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.ForeignKeyConstraint(
            ["user_id"], ["users.id"], ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_user_backup_codes_user_id",
        "user_backup_codes",
        ["user_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(
        "ix_user_backup_codes_user_id",
        table_name="user_backup_codes",
    )
    op.drop_table("user_backup_codes")

    op.drop_column("users", "totp_last_used_counter")
    op.drop_column("users", "totp_enabled")
    op.drop_column("users", "totp_secret")
    