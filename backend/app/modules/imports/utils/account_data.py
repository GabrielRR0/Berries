"""Borrar todo lo importado de un usuario. Solo depende de los modelos: lo usa el borrado de
la cuenta, y cargar los services desde allí cerraría un ciclo de importaciones."""

# ---------- Importaciones ----------
import uuid

from sqlalchemy import delete
from sqlalchemy.orm import Session

from app.modules.imports.models import BankRequest, ImportBatch, ImportItem, ImportRule, ImportSettings


# ---------- Funciones ----------
def delete_imports_of_user(db: Session, user_id: uuid.UUID) -> None:
    """No hace commit. Las filas antes que sus lotes."""
    for model in (ImportItem, ImportBatch, ImportRule, ImportSettings, BankRequest):
        db.execute(delete(model).where(model.user_id == user_id))
