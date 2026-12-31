"""create bank requests and import settings

Revision ID: 202612310002
Revises: 202612310001
Create Date: 2026-12-31

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '202612310002'
down_revision: Union[str, None] = '202612310001'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table('bank_requests',
    sa.Column('id', sa.UUID(), nullable=False),
    sa.Column('user_id', sa.UUID(), nullable=False),
    sa.Column('bank_key', sa.String(length=60), nullable=False),
    sa.Column('bank_name', sa.String(length=60), nullable=False),
    sa.Column('country', sa.String(length=40), nullable=False),
    sa.Column('file_format', sa.String(length=10), nullable=False),
    sa.Column('note', sa.Text(), nullable=True),
    sa.Column('status', sa.String(length=12), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.ForeignKeyConstraint(['user_id'], ['users.id'], ),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('user_id', 'bank_key', name='uq_bank_requests_user_bank')
    )
    op.create_index(op.f('ix_bank_requests_bank_key'), 'bank_requests', ['bank_key'], unique=False)
    op.create_index(op.f('ix_bank_requests_user_id'), 'bank_requests', ['user_id'], unique=False)
    op.create_table('import_settings',
    sa.Column('user_id', sa.UUID(), nullable=False),
    sa.Column('since_date', sa.Date(), nullable=True),
    sa.Column('match_days', sa.Integer(), nullable=False),
    sa.Column('skip_groups', sa.String(length=100), nullable=False),
    sa.ForeignKeyConstraint(['user_id'], ['users.id'], ),
    sa.PrimaryKeyConstraint('user_id')
    )


def downgrade() -> None:
    op.drop_table('import_settings')
    op.drop_index(op.f('ix_bank_requests_user_id'), table_name='bank_requests')
    op.drop_index(op.f('ix_bank_requests_bank_key'), table_name='bank_requests')
    op.drop_table('bank_requests')
