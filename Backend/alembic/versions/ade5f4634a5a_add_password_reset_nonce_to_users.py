"""add password_reset_nonce to users

Revision ID: ade5f4634a5a
Revises: 8a7cdf993d50
Create Date: 2026-12-28 10:35:34.476550

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'ade5f4634a5a'
down_revision: Union[str, Sequence[str], None] = '8a7cdf993d50'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column("password_reset_nonce", sa.String(length=64), nullable=True),
    )

def downgrade() -> None:
    op.drop_column("users", "password_reset_nonce")