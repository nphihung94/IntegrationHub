"""Add registration_id to execution_logs

Revision ID: b2c3d4e5f6a7
Revises: a1b2c3d4e5f6
Create Date: 2026-03-27
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID as PGUUID

revision = 'b2c3d4e5f6a7'
down_revision = 'a1b2c3d4e5f6'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        'execution_logs',
        sa.Column('registration_id', PGUUID(as_uuid=True), nullable=True),
    )
    op.create_index('ix_execution_logs_registration_id', 'execution_logs', ['registration_id'])


def downgrade() -> None:
    op.drop_index('ix_execution_logs_registration_id', table_name='execution_logs')
    op.drop_column('execution_logs', 'registration_id')
