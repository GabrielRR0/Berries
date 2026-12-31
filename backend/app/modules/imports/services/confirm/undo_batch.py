"""Deshacer lo que se guardó de un archivo: los saldos vuelven y las filas quedan pendientes."""

# ---------- Importaciones ----------
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.imports.contracts.resources import TrayResource
from app.modules.imports.models import ImportItem
from app.modules.imports.services.tray.discard import owned_batch
from app.modules.imports.services.tray.view import refreshed
from app.modules.transactions import Transaction, delete_transaction, lock_user_for_import


# ---------- Funciones ----------
def _created_by(db: Session, user_id: uuid.UUID, item: ImportItem) -> uuid.UUID | None:
    """El movimiento que creó la fila, si el usuario no lo borró a mano."""
    column = Transaction.transfer_id if item.transfer_id else Transaction.id
    query = select(Transaction.id).where(Transaction.user_id == user_id, column == (item.transfer_id or item.transaction_id))
    return db.scalar(query.limit(1))


def undo_batch(db: Session, user_id: uuid.UUID, batch_id: uuid.UUID) -> TrayResource:
    lock_user_for_import(db, user_id)
    batch = owned_batch(db, user_id, batch_id)
    query = select(ImportItem).where(ImportItem.batch_id == batch.id, ImportItem.status == "confirmed")
    for item in db.scalars(query).all():
        transaction_id = _created_by(db, user_id, item)
        if transaction_id:
            delete_transaction(db, transaction_id, user_id, commit=False)
            db.flush()
        item.status = "needs_info"
        item.transaction_id = item.transfer_id = None
    return refreshed(db, user_id)
