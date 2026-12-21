"""add payroll table (reconstructed)

Revision ID: bb758cea1eaf
Revises: b7c41d2e9f10
Create Date: 2026-12-17 13:00:00.000000

NOTE: The original version of this migration was applied to the shared
database but never committed. This file reproduces the live `payroll` table
exactly (introspected on 2026-12-17) so a fresh database can build the same
schema from base.

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'bb758cea1eaf'
down_revision: Union[str, Sequence[str], None] = 'b7c41d2e9f10'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'payroll',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('employee_id', sa.Integer(), nullable=False),
        sa.Column('basic_salary', sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column('pf', sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column('esi', sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column('gross_salary', sa.Numeric(precision=12, scale=2), nullable=True),
        sa.Column('net_salary', sa.Numeric(precision=12, scale=2), nullable=True),
        sa.Column('month', sa.Integer(), nullable=False),
        sa.Column('year', sa.Integer(), nullable=False),
        sa.Column(
            'created_at',
            sa.DateTime(timezone=True),
            server_default=sa.text('now()'),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(['employee_id'], ['employees.id'], ),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint(
            'employee_id', 'month', 'year',
            name='uq_employee_payroll_month_year',
        ),
    )
    op.create_index(op.f('ix_payroll_id'), 'payroll', ['id'], unique=False)


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index(op.f('ix_payroll_id'), table_name='payroll')
    op.drop_table('payroll')
