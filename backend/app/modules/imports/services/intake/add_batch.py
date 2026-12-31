"""Meter en la bandeja lo que el navegador leyó de un archivo, saltando lo ya conocido."""

# ---------- Importaciones ----------
import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.modules.imports.contracts.dto import BatchRowDto, CreateBatchDto
from app.modules.imports.contracts.resources import BatchResultResource
from app.modules.imports.errors import ImportLimitError, ImportNotFoundError
from app.modules.imports.models import ImportBatch, ImportItem
from app.modules.imports.services.tray.context import wallet_currencies
from app.modules.imports.services.tray.view import refreshed
from app.modules.transactions import find_existing_import_keys, lock_user_for_import, seal_import_key

# ---------- Constantes ----------
MAX_PENDING = 5000


# ---------- Funciones ----------
def _check_wallets(db: Session, user_id: uuid.UUID, rows: list[BatchRowDto]) -> None:
    used = {w for row in rows for w in (row.wallet_id, row.counter_wallet_id) if w}
    if used - set(wallet_currencies(db, user_id)):
        raise ImportNotFoundError("Alguna de las billeteras no existe.")


def _complete(amount, counter_amount) -> int:
    return (amount is not None) + (counter_amount is not None)


def _fields(row: BatchRowDto) -> dict:
    data = row.model_dump(exclude={"import_key", "alternate_keys", "group"})
    return {**data, "row_group": row.group, "client_key": row.import_key}


def _unknown_rows(db: Session, user_id: uuid.UUID, rows: list[BatchRowDto]) -> list[BatchRowDto]:
    """Sin lo que ya está en el historial."""
    keys = [key for row in rows for key in (row.import_key, *row.alternate_keys)]
    registered = set(find_existing_import_keys(db, user_id, keys))
    return [row for row in rows if not registered & {row.import_key, *row.alternate_keys}]


def _merge(db: Session, user_id: uuid.UUID, rows: list[BatchRowDto]) -> dict[str, BatchRowDto]:
    """firma -> fila nueva. La misma orden puede venir de dos archivos de Binance: gana la que
    trae los dos montos, y completa a la que ya estaba en la bandeja."""
    items = db.scalars(select(ImportItem).where(ImportItem.user_id == user_id))
    in_tray = {item.import_key: item for item in items}
    fresh: dict[str, BatchRowDto] = {}
    for row in rows:
        key = seal_import_key(user_id, row.import_key)
        known = in_tray.get(key)
        if known is None:
            other = fresh.get(key)
            if other is None or _complete(row.amount, row.counter_amount) > _complete(other.amount, other.counter_amount):
                fresh[key] = row
        elif known.status != "confirmed" and _complete(row.amount, row.counter_amount) > _complete(
            known.amount, known.counter_amount
        ):
            for name, value in _fields(row).items():
                setattr(known, name, value)
            known.source = "binance_c2c"
    return fresh


def _check_room(db: Session, user_id: uuid.UUID, adding: int) -> None:
    query = select(func.count()).select_from(ImportItem).where(
        ImportItem.user_id == user_id, ImportItem.status != "confirmed"
    )
    if db.scalar(query) + adding > MAX_PENDING:
        raise ImportLimitError("Tienes demasiadas filas pendientes. Guarda o descarta algunas primero.")


def add_batch(db: Session, user_id: uuid.UUID, dto: CreateBatchDto) -> BatchResultResource:
    lock_user_for_import(db, user_id)
    _check_wallets(db, user_id, dto.rows)
    fresh = _merge(db, user_id, _unknown_rows(db, user_id, dto.rows))
    _check_room(db, user_id, len(fresh))
    batch_id = None
    if fresh:
        batch = ImportBatch(user_id=user_id, source=dto.source)
        db.add(batch)
        db.flush()
        batch_id = batch.id
        for key, row in fresh.items():
            db.add(ImportItem(user_id=user_id, batch_id=batch_id, source=dto.source, import_key=key, **_fields(row)))
    return BatchResultResource(
        batch_id=batch_id, added=len(fresh), already_known=len(dto.rows) - len(fresh), tray=refreshed(db, user_id)
    )
