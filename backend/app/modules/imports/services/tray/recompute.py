"""Volver a cruzar todo lo pendiente. Se hace después de cada cambio, con todas las filas
juntas, para que el orden en que se suben los archivos no cambie el resultado."""

# ---------- Importaciones ----------
import uuid
from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.imports.models import ImportItem
from app.modules.imports.services.matching import Row, cross_match
from app.modules.imports.services.tray.context import load_context
from app.modules.imports.services.tray.references import attach_reference


# ---------- Tipos ----------
@dataclass
class Tray:
    # Filas sin confirmar, ya con su estado, en orden de fecha.
    pending: list[ImportItem]
    # id -> la fila como quedó tras el cruce (billeteras, tipo y montos definitivos).
    rows: dict[uuid.UUID, Row]


# ---------- Funciones ----------
def _row(item: ImportItem) -> Row:
    return Row(
        id=item.id, source=item.source, line=item.line, kind=item.kind, group=item.row_group,
        wallet_id=item.wallet_id, counter_wallet_id=item.counter_wallet_id, amount=item.amount,
        counter_amount=item.counter_amount, occurred_on=item.occurred_on, label=item.label,
        import_key=item.import_key, category=item.category, answer_action=item.answer_action,
        answer_wallet_id=item.answer_wallet_id, answer_amount=item.answer_amount,
        answer_category=item.answer_category, keep_anyway=item.keep_anyway,
        reference=item.reference, reference_out=item.reference, reference_in=item.reference,
    )


def _open_items(items: list[ImportItem]) -> list[ImportItem]:
    """Lo confirmado y lo que ya absorbió una fila confirmada no se vuelve a calcular."""
    confirmed = {item.id for item in items if item.status == "confirmed"}
    return [i for i in items if i.id not in confirmed and i.matched_item_id not in confirmed]


def recompute(db: Session, user_id: uuid.UUID) -> Tray:
    """No hace commit."""
    db.flush()
    query = select(ImportItem).where(ImportItem.user_id == user_id)
    items = sorted(db.scalars(query), key=lambda i: (i.occurred_on, i.source, i.line))
    pending = _open_items(items)
    rows = {item.id: _row(item) for item in pending}
    verdicts = cross_match(list(rows.values()), load_context(db, user_id, items))
    for item in pending:
        verdict = verdicts[item.id]
        item.status, item.reason = verdict.status, verdict.reason
        item.matched_item_id = verdict.matched_item_id
        if verdict.transaction_id and item.reference:
            attach_reference(db, user_id, verdict.transaction_id, item.reference)
    return Tray(pending, rows)
