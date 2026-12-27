"""add password_changed_at to users

Revision ID: 5198ff4db31d
Revises: d8991e746c8d
Create Date: 2026-12-27 19:57:03.525499

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '5198ff4db31d'
down_revision: Union[str, Sequence[str], None] = 'd8991e746c8d'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column(
            "password_changed_at",
            sa.DateTime(timezone=True),
            nullable=True,
        ),
    )


def downgrade() -> None:
    op.drop_column("users", "password_changed_at")
