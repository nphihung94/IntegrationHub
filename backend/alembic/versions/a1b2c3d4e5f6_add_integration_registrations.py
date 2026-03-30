"""add integration_registrations table

Revision ID: a1b2c3d4e5f6
Revises: 562d7d54ea47
Create Date: 2026-03-27

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = 'a1b2c3d4e5f6'
down_revision: Union[str, None] = '562d7d54ea47'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'integration_registrations',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('integration_id', sa.UUID(), nullable=False),
        sa.Column('workspace_id', sa.UUID(), nullable=False),
        sa.Column('app_name', sa.String(length=255), nullable=False),
        sa.Column('app_url', sa.String(length=500), nullable=True),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('token_prefix', sa.String(length=16), nullable=False),
        sa.Column('token_hash', sa.String(length=64), nullable=False),
        sa.Column('status', sa.Integer(), nullable=False),
        sa.Column('since', sa.Integer(), nullable=False),
        sa.Column('last_used', sa.Integer(), nullable=True),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_integration_registrations_integration_id', 'integration_registrations', ['integration_id'])
    op.create_index('ix_integration_registrations_workspace_id', 'integration_registrations', ['workspace_id'])


def downgrade() -> None:
    op.drop_index('ix_integration_registrations_workspace_id', table_name='integration_registrations')
    op.drop_index('ix_integration_registrations_integration_id', table_name='integration_registrations')
    op.drop_table('integration_registrations')
