"""Lo que entra y sale del cruce, en objetos simples."""

# ---------- Importaciones ----------
import uuid
from dataclasses import dataclass, field
from datetime import date
from decimal import Decimal


# ---------- Tipos ----------
@dataclass
class Row:
    """Una fila pendiente. Al aplicar una respuesta cambian kind, billeteras y montos."""

    id: uuid.UUID
    source: str
    line: int
    kind: str
    group: str
    wallet_id: uuid.UUID | None
    counter_wallet_id: uuid.UUID | None
    amount: Decimal | None
    counter_amount: Decimal | None
    occurred_on: date
    label: str
    import_key: str
    category: str = ""
    answer_action: str | None = None
    answer_wallet_id: uuid.UUID | None = None
    answer_amount: Decimal | None = None
    answer_category: str | None = None
    keep_anyway: bool = False
    # Numero de la operacion en el banco o en Binance, y el de cada lado si es transferencia.
    reference: str | None = None
    reference_out: str | None = None
    reference_in: str | None = None


@dataclass
class Registered:
    """Un movimiento que ya está en el historial."""

    wallet_id: uuid.UUID
    type: str
    amount: Decimal
    occurred_on: date
    is_transfer: bool
    # Archivos cuyas filas NO pueden explicarse con este movimiento (ya salió de una de ellas).
    used_by: frozenset[str] = frozenset()
    transaction_id: uuid.UUID | None = None
    reference: str | None = None


@dataclass
class Rule:
    source: str
    kind: str
    pattern: str
    action: str
    wallet_id: uuid.UUID | None = None
    category: str | None = None


@dataclass
class MatchContext:
    # billetera del usuario -> moneda.
    currencies: dict[uuid.UUID, str]
    registered: list[Registered] = field(default_factory=list)
    # firmas de importación que ya están en el historial.
    registered_keys: set[str] = field(default_factory=set)
    rules: list[Rule] = field(default_factory=list)
    # ---------- Ajustes del usuario ----------
    since: date | None = None
    match_days: int = 1
    skip_groups: frozenset[str] = frozenset()


@dataclass
class Verdict:
    status: str
    reason: str | None = None
    matched_item_id: uuid.UUID | None = None
    # La mitad de una transferencia ya guardada que esta fila explica.
    transaction_id: uuid.UUID | None = None
