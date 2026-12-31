"""Quitar de la bandeja."""

# ---------- Importaciones ----------
import uuid

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.modules.imports.contracts.resources import TrayResource
from app.modules.imports.errors import ImportNotFoundError
from app.modules.imports.models import ImportBatch, ImportItem
from app.modules.imports.services.tray.view import refreshed


# ---------- Funciones ----------
def owned_batch(db: Session, user_id: uuid.UUID, batch_id: uuid.UUID) -> ImportBatch:
    batch = db.get(ImportBatch, batch_id)
    if batch is None or batch.user_id != user_id:
        raise ImportNotFoundError("Esa importación no existe.")
    return batch


def discard_batch(db: Session, user_id: uuid.UUID, batch_id: uuid.UUID) -> TrayResource:
    """Borra lo pendiente de un archivo; lo ya guardado se queda."""
    batch = owned_batch(db, user_id, batch_id)
    db.execute(delete(ImportItem).where(ImportItem.batch_id == batch.id, ImportItem.status != "confirmed"))
    if db.scalar(select(ImportItem.id).where(ImportItem.batch_id == batch.id).limit(1)) is None:
        db.delete(batch)
    return refreshed(db, user_id)

