"""Guardar lo que está listo, por tramos: cada tramo es todo o nada.

El saldo se comprueba al FINAL del tramo, no fila por fila: algunos bancos no traen la hora y
dentro de un mismo día un gasto puede quedar antes del ingreso que lo cubrió. Por eso los
tramos se cortan entre días."""

# ---------- Importaciones ----------
import uuid
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.imports.contracts.resources import ConfirmResultResource
from app.modules.imports.models import ImportItem
from app.modules.imports.services.confirm.apply import apply_row
from app.modules.imports.services.tray.recompute import recompute
from app.modules.imports.services.tray.view import refreshed
from app.modules.transactions import lock_user_for_import, warm_reference_rates
from app.modules.wallets import InsufficientBalanceError, list_wallets_for_user

# ---------- Constantes ----------
CHUNK = 200


# ---------- Funciones ----------
def _cut_by_day(ready: list[ImportItem]) -> list[ImportItem]:
    """Hasta CHUNK filas sin partir un día (salvo que un solo día tenga más)."""
    if len(ready) <= CHUNK:
        return ready
    next_day = ready[CHUNK].occurred_on
    whole_days = [item for item in ready[:CHUNK] if item.occurred_on != next_day]
    return whole_days or ready[:CHUNK]


def _balances(db: Session, user_id: uuid.UUID) -> dict[uuid.UUID, tuple[str, Decimal]]:
    return {w.id: (w.name, w.balance) for w in list_wallets_for_user(db, user_id)}


def _check_balances(before: dict, after: dict) -> None:
    for wallet_id, (name, balance) in after.items():
        if balance < 0 and balance < before[wallet_id][1]:
            raise InsufficientBalanceError(
                f"No se puede guardar: a {name} le faltarían {-balance:f}. "
                "Ajusta su saldo o sube el archivo de donde entró ese dinero."
            )


def _warm_rates(db: Session, user_id: uuid.UUID) -> None:
    """Las tasas se buscan antes (guardan con su propio commit): una fecha por día."""
    query = select(ImportItem.occurred_on, ImportItem.occurred_at).where(
        ImportItem.user_id == user_id, ImportItem.status == "ready"
    )
    by_day = dict(db.execute(query).all())
    warm_reference_rates(db, user_id, list(_balances(db, user_id)), list(by_day.values()))


def confirm_ready(db: Session, user_id: uuid.UUID) -> ConfirmResultResource:
    _warm_rates(db, user_id)
    lock_user_for_import(db, user_id)
    tray = recompute(db, user_id)
    ready = sorted((i for i in tray.pending if i.status == "ready"), key=lambda i: (i.occurred_at, i.line))
    chunk = _cut_by_day(ready)
    before = _balances(db, user_id)
    try:
        for item in chunk:
            apply_row(db, user_id, item, tray.rows[item.id])
        _check_balances(before, _balances(db, user_id))
        db.flush()
    except Exception:
        db.rollback()
        raise
    return ConfirmResultResource(confirmed=len(chunk), remaining=len(ready) - len(chunk), tray=refreshed(db, user_id))
