"""Lo que ve la pantalla."""

# ---------- Importaciones ----------
import uuid
from collections import Counter
from datetime import datetime, timedelta, timezone

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.modules.imports.contracts.resources import BatchResource, ItemResource, TrayResource
from app.modules.imports.models import ImportBatch, ImportItem
from app.modules.imports.services.matching import Row, text_pattern
from app.modules.imports.services.tray.recompute import Tray, recompute

# ---------- Constantes ----------
EXPIRES_AFTER = timedelta(days=90)


# ---------- Funciones ----------
def _item(item: ImportItem, row: Row) -> ItemResource:
    return ItemResource(
        id=item.id, batch_id=item.batch_id, source=item.source, line=item.line, group=item.row_group,
        original_kind=item.kind, kind=row.kind, status=item.status, reason=item.reason,
        matched_item_id=item.matched_item_id, wallet_id=row.wallet_id,
        counter_wallet_id=row.counter_wallet_id, amount=row.amount, counter_amount=row.counter_amount,
        fee=item.fee, occurred_at=item.occurred_at, occurred_on=item.occurred_on, label=item.label,
        detail=item.detail, category=row.category, answered=item.answer_action is not None or item.keep_anyway,
        question_key=f"{item.source}|{item.kind}|{text_pattern(item.label)}",
    )


def _batches(db: Session, user_id: uuid.UUID) -> list[BatchResource]:
    query = select(ImportItem.batch_id, ImportItem.status).where(ImportItem.user_id == user_id)
    counts = Counter((batch_id, status == "confirmed") for batch_id, status in db.execute(query))
    batches = db.scalars(
        select(ImportBatch).where(ImportBatch.user_id == user_id).order_by(ImportBatch.created_at.desc())
    )
    return [
        BatchResource(
            id=batch.id, source=batch.source, created_at=batch.created_at,
            pending=counts[(batch.id, False)], confirmed=counts[(batch.id, True)],
        )
        for batch in batches
    ]


def _drop_expired(db: Session, user_id: uuid.UUID) -> None:
    """Lo que nadie confirmó en 90 días se borra."""
    limit = datetime.now(timezone.utc) - EXPIRES_AFTER
    db.execute(
        delete(ImportItem).where(
            ImportItem.user_id == user_id, ImportItem.status != "confirmed", ImportItem.created_at < limit
        )
    )


def tray_resource(db: Session, user_id: uuid.UUID, tray: Tray) -> TrayResource:
    return TrayResource(
        items=[_item(item, tray.rows[item.id]) for item in tray.pending], batches=_batches(db, user_id)
    )


def refreshed(db: Session, user_id: uuid.UUID) -> TrayResource:
    """Recalcula, guarda y devuelve la bandeja."""
    tray = recompute(db, user_id)
    resource = tray_resource(db, user_id, tray)
    db.commit()
    return resource


def view_tray(db: Session, user_id: uuid.UUID) -> TrayResource:
    _drop_expired(db, user_id)
    return refreshed(db, user_id)
