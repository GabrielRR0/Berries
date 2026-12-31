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
SAME_NUMBER = "Ya lo tienes: el mismo número de operación y monto."
SAME_NUMBER_ASK = "Tienes uno con el mismo número y monto, en otra fecha u otra cuenta. ¿Es este mismo?"
# Un numero muy corto (ej. el numero de fila de una planilla) no identifica nada.
MIN_REFERENCE = 4
NUMBER_DAYS = 2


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


def _take_number(
    pool: list[Registered], row: Row, reference: str | None, kind: str, amount: Decimal | None
) -> Registered | None:
    """El movimiento con ese numero de operacion, sentido y monto, sea de la fecha que sea."""
    if not reference or len(reference) < MIN_REFERENCE:
        return None
    for index, entry in enumerate(pool):
        if (
            entry.reference == reference
            and row.source not in entry.used_by
            and entry.type == kind
            and same_amount(entry.amount, amount)
        ):
            return pool.pop(index)
    return None


def _by_number(entry: Registered, row: Row, wallet_id: uuid.UUID | None) -> Verdict:
    """Seguro si ademas coinciden la cuenta y las fechas; si no, se pregunta."""
    near = days_between(entry.occurred_on, row.occurred_on) <= NUMBER_DAYS
    if near and wallet_id in (None, entry.wallet_id):
        return Verdict("registered", SAME_NUMBER)
    return Verdict("possible_duplicate", SAME_NUMBER_ASK)


def _check_movement(row: Row, pool: list[Registered]) -> Verdict | None:
    numbered = _take_number(pool, row, row.reference, row.kind, row.amount)
    if numbered:
        verdict = _by_number(numbered, row, row.wallet_id)
        if verdict.status == "registered" and numbered.is_transfer:
            verdict.transaction_id = numbered.transaction_id
        return verdict
    entry = _take(pool, row, row.wallet_id, row.kind, row.amount)
    if entry is None:
        return None
    if not entry.is_transfer:
        return Verdict("possible_duplicate", SIMILAR)
    return Verdict("registered", ALREADY, transaction_id=entry.transaction_id)


def _check_transfer(row: Row, pool: list[Registered]) -> Verdict | None:
    sides = [
        (_take_number(pool, row, row.reference_out, "expense", row.amount), row.wallet_id),
        (_take_number(pool, row, row.reference_in, "income", row.counter_amount), row.counter_wallet_id),
    ]
    numbered = [_by_number(entry, row, wallet_id) for entry, wallet_id in sides if entry]
    if numbered:
        return next((v for v in numbered if v.status == "registered"), numbered[0])
    out = _take(pool, row, row.wallet_id, "expense", row.amount)
    arrived = _take(pool, row, row.counter_wallet_id, "income", row.counter_amount)
    return Verdict("possible_duplicate", SIMILAR) if out or arrived else None


def check_registered(row: Row, pool: list[Registered]) -> Verdict | None:
    """Consume de `pool` lo que explica la fila."""
    return _check_transfer(row, pool) if row.kind == "transfer" else _check_movement(row, pool)
