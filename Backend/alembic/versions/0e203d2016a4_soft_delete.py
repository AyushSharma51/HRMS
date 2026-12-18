"""soft_delete

Revision ID: 0e203d2016a4
Revises: c3d8f1a2b4e6
Create Date: 2026-12-17 15:19:45.343354

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = '0e203d2016a4'
down_revision: Union[str, Sequence[str], None] = 'c3d8f1a2b4e6'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None



def upgrade() -> None:
    op.add_column(
        "employees",
        sa.Column(
            "is_deleted",
            sa.Boolean(),
            server_default="false",
            nullable=False,
        ),
    )
    op.add_column(
        "employees",
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("employees", "deleted_at")
    op.drop_column("employees", "is_deleted")
