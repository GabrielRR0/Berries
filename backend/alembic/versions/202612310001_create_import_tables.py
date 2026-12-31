"""create import tables

Revision ID: 202612310001
Revises: 202610100001
Create Date: 2026-12-31

Tres tablas nuevas, sin tocar las existentes. Los montos y textos van cifrados (columnas Text).

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '202612310001'
down_revision: Union[str, None] = '202610100001'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table('import_batches',
    sa.Column('id', sa.UUID(), nullable=False),
    sa.Column('user_id', sa.UUID(), nullable=False),
    sa.Column('source', sa.String(length=20), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.ForeignKeyConstraint(['user_id'], ['users.id'], ),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_import_batches_user_id'), 'import_batches', ['user_id'], unique=False)
    op.create_table('import_rules',
    sa.Column('id', sa.UUID(), nullable=False),
    sa.Column('user_id', sa.UUID(), nullable=False),
    sa.Column('source', sa.String(length=20), nullable=False),
    sa.Column('kind', sa.String(length=10), nullable=False),
    sa.Column('pattern', sa.Text(), nullable=False),
    sa.Column('action', sa.String(length=10), nullable=False),
    sa.Column('wallet_id', sa.UUID(), nullable=True),
    sa.Column('category', sa.Text(), nullable=True),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.ForeignKeyConstraint(['user_id'], ['users.id'], ),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_import_rules_user_id'), 'import_rules', ['user_id'], unique=False)
    op.create_table('import_items',
    sa.Column('id', sa.UUID(), nullable=False),
    sa.Column('user_id', sa.UUID(), nullable=False),
    sa.Column('batch_id', sa.UUID(), nullable=False),
    sa.Column('source', sa.String(length=20), nullable=False),
    sa.Column('line', sa.Integer(), nullable=False),
    sa.Column('kind', sa.String(length=10), nullable=False),
    sa.Column('row_group', sa.String(length=20), nullable=False),
    sa.Column('wallet_id', sa.UUID(), nullable=True),
    sa.Column('counter_wallet_id', sa.UUID(), nullable=True),
    sa.Column('amount', sa.Text(), nullable=True),
    sa.Column('counter_amount', sa.Text(), nullable=True),
    sa.Column('fee', sa.Text(), nullable=False),
    sa.Column('occurred_at', sa.DateTime(timezone=True), nullable=False),
    sa.Column('occurred_on', sa.Date(), nullable=False),
    sa.Column('label', sa.Text(), nullable=False),
    sa.Column('detail', sa.Text(), nullable=True),
    sa.Column('category', sa.Text(), nullable=False),
    sa.Column('client_key', sa.Text(), nullable=False),
    sa.Column('import_key', sa.String(length=64), nullable=False),
    sa.Column('answer_action', sa.String(length=10), nullable=True),
    sa.Column('answer_wallet_id', sa.UUID(), nullable=True),
    sa.Column('answer_amount', sa.Text(), nullable=True),
    sa.Column('answer_category', sa.Text(), nullable=True),
    sa.Column('keep_anyway', sa.Boolean(), nullable=False),
    sa.Column('status', sa.String(length=20), nullable=False),
    sa.Column('matched_item_id', sa.UUID(), nullable=True),
    sa.Column('reason', sa.Text(), nullable=True),
    sa.Column('transaction_id', sa.UUID(), nullable=True),
    sa.Column('transfer_id', sa.UUID(), nullable=True),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.ForeignKeyConstraint(['batch_id'], ['import_batches.id'], ),
    sa.ForeignKeyConstraint(['user_id'], ['users.id'], ),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_import_items_batch_id'), 'import_items', ['batch_id'], unique=False)
    op.create_index(op.f('ix_import_items_import_key'), 'import_items', ['import_key'], unique=False)
    op.create_index(op.f('ix_import_items_user_id'), 'import_items', ['user_id'], unique=False)


def downgrade() -> None:
    op.drop_index(op.f('ix_import_items_user_id'), table_name='import_items')
    op.drop_index(op.f('ix_import_items_import_key'), table_name='import_items')
    op.drop_index(op.f('ix_import_items_batch_id'), table_name='import_items')
    op.drop_table('import_items')
    op.drop_index(op.f('ix_import_rules_user_id'), table_name='import_rules')
    op.drop_table('import_rules')
    op.drop_index(op.f('ix_import_batches_user_id'), table_name='import_batches')
    op.drop_table('import_batches')
