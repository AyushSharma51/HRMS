"""add password_reset_nonce to users

Revision ID: a59679037637
Revises: ade5f4634a5a
Create Date: 2026-12-28 10:42:42.035170

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a59679037637'
down_revision: Union[str, Sequence[str], None] = 'ade5f4634a5a'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column("password_reset_nonce", sa.String(length=64), nullable=True),
    )

def downgrade() -> None:
    op.drop_column("users", "password_reset_nonce")
