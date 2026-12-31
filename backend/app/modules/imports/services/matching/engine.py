"""El orden del cruce."""

# ---------- Importaciones ----------
import uuid

from app.modules.imports.services.matching.answers import apply_answer, apply_rules
from app.modules.imports.services.matching.p2p import match_p2p
from app.modules.imports.services.matching.registered import check_registered
from app.modules.imports.services.matching.shared.types import MatchContext, Row, Verdict
from app.modules.imports.services.matching.status import final_status


# ---------- Constantes ----------
OUT_BY_SETTINGS = "Fuera por tus ajustes."


# ---------- Funciones ----------
def _out_by_settings(row: Row, context: MatchContext) -> bool:
    too_old = context.since is not None and row.occurred_on < context.since
    return too_old or row.group in context.skip_groups


def _settled(rows: list[Row], context: MatchContext) -> dict[uuid.UUID, Verdict]:
    """Lo que no entra en el cruce: descartado por el usuario o ya registrado por su huella."""
    verdicts = {}
    for row in rows:
        if row.answer_action == "ignore":
            verdicts[row.id] = Verdict("discarded")
        elif _out_by_settings(row, context):
            verdicts[row.id] = Verdict("discarded", OUT_BY_SETTINGS)
        elif row.import_key in context.registered_keys:
            verdicts[row.id] = Verdict("registered", "Ya lo habías registrado.")
    return verdicts


def cross_match(rows: list[Row], context: MatchContext) -> dict[uuid.UUID, Verdict]:
    """Modifica `rows` (billeteras, tipo y montos definitivos) y devuelve su estado."""
    verdicts = _settled(rows, context)
    open_rows = [row for row in rows if row.id not in verdicts]
    for row in open_rows:
        if row.answer_action or row.answer_wallet_id or row.answer_amount:
            apply_answer(row, context)
    verdicts.update(match_p2p(open_rows, context))

    open_rows = sorted(
        (row for row in open_rows if row.id not in verdicts), key=lambda r: (r.occurred_on, r.line)
    )
    apply_rules(open_rows, context)
    pool = list(context.registered)
    for row in open_rows:
        if row.answer_action == "ignore":
            verdicts[row.id] = Verdict("discarded", "Según una respuesta que guardaste.")
            continue
        found = None if row.keep_anyway else check_registered(row, pool)
        verdicts[row.id] = found or final_status(row, context)
    return verdicts
