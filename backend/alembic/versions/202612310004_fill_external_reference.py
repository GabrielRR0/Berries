"""Rellenar el numero de operacion en los movimientos que ya estaban guardados.

Solo escribe la columna vacia de lo que vino de un archivo, una captura o una transferencia; no
toca montos, saldos ni descripciones. Lo escrito a mano no se interpreta.

Revision ID: 202612310004
Revises: 202612310003
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

from app.common.crypto import EncryptedString
from app.modules.transactions.utils.reference_text import reference_in_text

revision: str = '202612310004'
down_revision: Union[str, None] = '202612310003'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

transactions = sa.table(
    'transactions',
    sa.column('id', sa.Uuid()),
    sa.column('source', sa.String()),
    sa.column('transfer_id', sa.Uuid()),
    sa.column('description', EncryptedString()),
    sa.column('external_reference', EncryptedString()),
)


def upgrade() -> None:
    connection = op.get_bind()
    query = sa.select(transactions.c.id, transactions.c.description).where(
        transactions.c.external_reference.is_(None),
        sa.or_(transactions.c.source != 'manual', transactions.c.transfer_id.is_not(None)),
    )
    for row in connection.execute(query).all():
        reference = reference_in_text(row.description)
        if reference:
            connection.execute(
                transactions.update().where(transactions.c.id == row.id).values(external_reference=reference)
            )


def downgrade() -> None:
    # La columna se elimina en la revision anterior.
    pass
