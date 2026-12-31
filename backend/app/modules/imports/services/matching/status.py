"""¿A la fila le falta algo para poder guardarse?"""

# ---------- Importaciones ----------
from app.modules.imports.contracts.enums import UNEXPLAINED_GROUPS
from app.modules.imports.services.matching.shared.types import MatchContext, Row, Verdict


# ---------- Funciones ----------
def _missing_in_transfer(row: Row, context: MatchContext) -> str | None:
    source = context.currencies.get(row.wallet_id)
    target = context.currencies.get(row.counter_wallet_id)
    if source is None or target is None:
        return "Falta elegir la otra billetera."
    if row.wallet_id == row.counter_wallet_id:
        return "Las dos billeteras son la misma."
    if source == target:
        row.counter_amount = row.counter_amount or row.amount
        row.amount = row.amount or row.counter_amount
    if row.amount is None:
        return f"Falta cuánto salió en {source}."
    if row.counter_amount is None:
        return f"Falta cuánto llegó en {target}."
    return None


def _missing(row: Row, context: MatchContext) -> str | None:
    if row.kind == "transfer":
        return _missing_in_transfer(row, context)
    if context.currencies.get(row.wallet_id) is None:
        return "Falta elegir la billetera."
    if row.group in UNEXPLAINED_GROUPS and not (row.answer_action or row.keep_anyway):
        return "Por aclarar: el archivo no dice de dónde viene o a dónde va."
    return None


def final_status(row: Row, context: MatchContext) -> Verdict:
    missing = _missing(row, context)
    return Verdict("needs_info", missing) if missing else Verdict("ready")
