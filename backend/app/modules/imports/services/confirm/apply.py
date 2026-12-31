"""Registrar una fila lista (sin commit)."""

# ---------- Importaciones ----------
import uuid

from sqlalchemy.orm import Session

from app.modules.imports.models import ImportItem
from app.modules.imports.services.matching import Row
from app.modules.transactions import create_transaction
from app.modules.wallets import execute_transfer


# ---------- Funciones ----------
def _transfer(db: Session, user_id: uuid.UUID, item: ImportItem, row: Row) -> None:
    transfer_id = uuid.uuid4()
    execute_transfer(
        db, user_id, row.wallet_id, row.counter_wallet_id, row.amount,
        fee=item.fee, converted_amount=row.counter_amount, occurred_at=item.occurred_at,
        import_key=item.client_key, note=item.detail,
        reference_out=row.reference_out, reference_in=row.reference_in,
        commit=False, require_balance=False, transfer_id=transfer_id,
    )
    item.transfer_id = transfer_id


def _movement(db: Session, user_id: uuid.UUID, item: ImportItem, row: Row) -> None:
    created = create_transaction(
        db, user_id, row.wallet_id, row.kind, row.amount, row.category,
        description=item.detail, occurred_at=item.occurred_at, source="import",
        commit=False, import_key=item.client_key, external_reference=item.reference,
    )
    item.transaction_id = created.id


def apply_row(db: Session, user_id: uuid.UUID, item: ImportItem, row: Row) -> None:
    register = _transfer if row.kind == "transfer" else _movement
    register(db, user_id, item, row)
    item.status, item.reason = "confirmed", None
