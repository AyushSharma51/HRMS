"""restore leave_requests table

Revision ID: c7785d7b0ac5
Revises: 70b7df0afb74
Create Date: 2026-12-24 10:06:26.970561

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'c7785d7b0ac5'
down_revision: Union[str, Sequence[str], None] = '70b7df0afb74'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table('leave_requests',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('employee_id', sa.Integer(), nullable=False),
    sa.Column('leave_type', sa.String(length=20), nullable=False),
    sa.Column('from_date', sa.Date(), nullable=False),
    sa.Column('to_date', sa.Date(), nullable=False),
    sa.Column('total_days', sa.Integer(), nullable=False),
    sa.Column('reason', sa.String(length=500), nullable=False),
    sa.Column('status', sa.String(length=20), nullable=False),
    sa.Column('reviewed_by_id', sa.Integer(), nullable=True),
    sa.Column('reviewed_at', sa.DateTime(timezone=True), nullable=True),
    sa.Column('review_note', sa.String(length=500), nullable=True),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
    sa.CheckConstraint("leave_type IN ('casual', 'sick', 'bereavement')", name='ck_leave_requests_type'),
    sa.CheckConstraint("status IN ('pending', 'approved', 'rejected')", name='ck_leave_requests_status'),
    sa.CheckConstraint('from_date <= to_date', name='ck_leave_requests_date_order'),
    sa.CheckConstraint('total_days BETWEEN 1 AND 3', name='ck_leave_requests_max_days'),
    sa.ForeignKeyConstraint(['employee_id'], ['employees.id'], ),
    sa.ForeignKeyConstraint(['reviewed_by_id'], ['users.id'], ),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index('ix_leave_requests_employee_from_date', 'leave_requests', ['employee_id', 'from_date'], unique=False)
    op.create_index(op.f('ix_leave_requests_id'), 'leave_requests', ['id'], unique=False)
    op.create_index('ix_leave_requests_status', 'leave_requests', ['status'], unique=False)


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index('ix_leave_requests_status', table_name='leave_requests')
    op.drop_index(op.f('ix_leave_requests_id'), table_name='leave_requests')
    op.drop_index('ix_leave_requests_employee_from_date', table_name='leave_requests')
    op.drop_table('leave_requests')