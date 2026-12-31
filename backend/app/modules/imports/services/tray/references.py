"""El archivo del banco llego despues de guardar la venta o compra: su referencia se anota en
el lado del banco. Solo agrega el dato; no toca montos ni saldos."""

# ---------- Importaciones ----------
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.transactions import Transaction


# ---------- Funciones ----------
def attach_reference(db: Session, user_id: uuid.UUID, transaction_id: uuid.UUID, reference: str) -> None:
    """Se escribe si ese lado esta vacio o solo repite el numero del otro lado."""
    leg = db.get(Transaction, transaction_id)
    if leg is None or leg.user_id != user_id:
        return
    query = select(Transaction).where(
        Transaction.user_id == user_id, Transaction.transfer_id == leg.transfer_id, Transaction.id != leg.id
    )
    others = {other.external_reference for other in db.scalars(query)}
    if leg.external_reference is None or leg.external_reference in others:
        leg.external_reference = reference
