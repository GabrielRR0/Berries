"""Lo que el cruce necesita saber del usuario: billeteras, historial y respuestas recordadas."""

# ---------- Importaciones ----------
import uuid
from datetime import datetime, time, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.imports.models import ImportItem, ImportRule, ImportSettings
from app.modules.imports.services.matching import MatchContext, Registered, Rule
from app.modules.transactions import Transaction, find_by_reference
from app.modules.wallets import list_wallets_for_user

# ---------- Constantes ----------
# Margen alrededor de las fechas del archivo para buscar en el historial.
MARGIN = timedelta(days=2)


# ---------- Funciones ----------
def wallet_currencies(db: Session, user_id: uuid.UUID) -> dict[uuid.UUID, str]:
    return {wallet.id: wallet.currency for wallet in list_wallets_for_user(db, user_id)}


def _used_by(items: list[ImportItem]) -> dict[uuid.UUID, set[str]]:
    """Movimiento o transferencia creada al confirmar -> archivos que ya explica: el de la fila
    y los de las filas que absorbió."""
    used: dict[uuid.UUID, set[str]] = {}
    absorbed: dict[uuid.UUID, set[str]] = {}
    for item in items:
        if item.matched_item_id:
            absorbed.setdefault(item.matched_item_id, set()).add(item.source)
    for item in items:
        created = item.transfer_id or item.transaction_id
        if item.status == "confirmed" and created:
            used[created] = {item.source} | absorbed.get(item.id, set())
    return used


def _history(db: Session, user_id: uuid.UUID, items: list[ImportItem]) -> list[Registered]:
    if not items:
        return []
    first = datetime.combine(min(i.occurred_on for i in items), time.min, timezone.utc) - MARGIN
    last = datetime.combine(max(i.occurred_on for i in items), time.max, timezone.utc) + MARGIN
    query = select(Transaction).where(Transaction.user_id == user_id, Transaction.occurred_at.between(first, last))
    used = _used_by(items)
    found = {tx.id: tx for tx in db.scalars(query)}
    # Con numero de operacion se busca en todo el historial, no solo cerca de estas fechas.
    references = {item.reference for item in items if item.reference}
    found.update({tx.id: tx for tx in find_by_reference(db, user_id, references)})
    return [
        Registered(
            wallet_id=tx.wallet_id,
            type=tx.type,
            amount=tx.amount,
            occurred_on=tx.occurred_at.date(),
            is_transfer=tx.transfer_id is not None,
            used_by=frozenset(used.get(tx.transfer_id or tx.id, ())),
            transaction_id=tx.id,
            reference=tx.external_reference,
        )
        for tx in found.values()
    ]


def _registered_keys(db: Session, user_id: uuid.UUID, keys: list[str]) -> set[str]:
    query = select(Transaction.import_key).where(Transaction.user_id == user_id, Transaction.import_key.in_(keys))
    return set(db.scalars(query)) if keys else set()


def _rules(db: Session, user_id: uuid.UUID) -> list[Rule]:
    rows = db.scalars(select(ImportRule).where(ImportRule.user_id == user_id))
    return [Rule(r.source, r.kind, r.pattern, r.action, r.wallet_id, r.category) for r in rows]


def _settings(db: Session, user_id: uuid.UUID) -> dict:
    stored = db.get(ImportSettings, user_id)
    if stored is None:
        return {}
    skipped = frozenset(filter(None, stored.skip_groups.split(",")))
    return {"since": stored.since_date, "match_days": stored.match_days, "skip_groups": skipped}


def load_context(db: Session, user_id: uuid.UUID, items: list[ImportItem]) -> MatchContext:
    return MatchContext(
        currencies=wallet_currencies(db, user_id),
        registered=_history(db, user_id, items),
        registered_keys=_registered_keys(db, user_id, [i.import_key for i in items if i.status != "confirmed"]),
        rules=_rules(db, user_id),
        **_settings(db, user_id),
    )
