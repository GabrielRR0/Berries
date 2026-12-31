"""Comparar con lo que ya está en el historial, para no registrar lo mismo dos veces.
Cada movimiento registrado explica una sola fila."""

# ---------- Importaciones ----------
import uuid
from decimal import Decimal

from app.modules.imports.services.matching.shared.text import DAYS_TOLERANCE, days_between, same_amount
from app.modules.imports.services.matching.shared.types import Registered, Row, Verdict

# ---------- Constantes ----------
SIMILAR = "Ya tienes un movimiento igual registrado. ¿Es este mismo?"
ALREADY = "Ya está en tu historial (es parte de una transferencia)."


# ---------- Funciones ----------
def _take(
    pool: list[Registered], row: Row, wallet_id: uuid.UUID | None, kind: str, amount: Decimal | None
) -> Registered | None:
    for index, entry in enumerate(pool):
        if (
            entry.wallet_id == wallet_id
            and row.source not in entry.used_by
            and entry.type == kind
            and same_amount(entry.amount, amount)
            and days_between(entry.occurred_on, row.occurred_on) <= DAYS_TOLERANCE
        ):
            return pool.pop(index)
    return None


def _check_movement(row: Row, pool: list[Registered]) -> Verdict | None:
    entry = _take(pool, row, row.wallet_id, row.kind, row.amount)
    if entry is None:
        return None
    return Verdict("registered", ALREADY) if entry.is_transfer else Verdict("possible_duplicate", SIMILAR)


def _check_transfer(row: Row, pool: list[Registered]) -> Verdict | None:
    out = _take(pool, row, row.wallet_id, "expense", row.amount)
    arrived = _take(pool, row, row.counter_wallet_id, "income", row.counter_amount)
    return Verdict("possible_duplicate", SIMILAR) if out or arrived else None


def check_registered(row: Row, pool: list[Registered]) -> Verdict | None:
    """Consume de `pool` lo que explica la fila."""
    return _check_transfer(row, pool) if row.kind == "transfer" else _check_movement(row, pool)
