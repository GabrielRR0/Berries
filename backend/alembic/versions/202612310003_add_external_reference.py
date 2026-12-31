"""Numero del banco o de Binance en su propia columna.

Revision ID: 202612310003
Revises: 202612310002
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


revision: str = '202612310003'
down_revision: Union[str, None] = '202612310002'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('transactions', sa.Column('external_reference', sa.Text(), nullable=True))
    op.add_column('import_items', sa.Column('reference', sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column('import_items', 'reference')
    op.drop_column('transactions', 'external_reference')
