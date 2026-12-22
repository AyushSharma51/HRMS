"""merge migration heads

Revision ID: 395d8d2ea6b0
Revises: 01ed1aeedf11, b946bd3e4b65
Create Date: 2026-12-22 12:34:33.212280

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '395d8d2ea6b0'
down_revision: Union[str, Sequence[str], None] = ('01ed1aeedf11', 'b946bd3e4b65')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
