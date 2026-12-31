"""Comparar textos y montos."""

# ---------- Importaciones ----------
import re
import unicodedata
from datetime import date
from decimal import Decimal

# ---------- Constantes ----------
AMOUNT_TOLERANCE = Decimal("0.01")
DAYS_TOLERANCE = 1


# ---------- Funciones ----------
def text_pattern(label: str) -> str:
    """«PAGO MOVIL 0412-555 Recibido» -> «pago movil recibido»: lo que se repite entre filas."""
    plain = unicodedata.normalize("NFKD", label).encode("ascii", "ignore").decode().lower()
    return " ".join(re.sub(r"[^a-z]+", " ", plain).split())[:120]


def same_amount(one: Decimal | None, other: Decimal | None) -> bool:
    return one is not None and other is not None and abs(one - other) <= AMOUNT_TOLERANCE


def days_between(one: date, other: date) -> int:
    return abs((one - other).days)
