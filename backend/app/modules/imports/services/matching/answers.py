"""Aplicar a una fila la respuesta del usuario (o una regla recordada)."""

# ---------- Importaciones ----------
from app.modules.imports.services.matching.shared.text import text_pattern
from app.modules.imports.services.matching.shared.types import MatchContext, Row, Rule


# ---------- Funciones ----------
def _as_transfer(row: Row, context: MatchContext) -> None:
    """Un ingreso o gasto que en realidad viene de (o va a) otra billetera del usuario."""
    other, own, value = row.answer_wallet_id, row.wallet_id, row.amount
    same = context.currencies.get(other) == context.currencies.get(own)
    other_amount = value if same else row.answer_amount
    if row.kind == "income":
        row.wallet_id, row.counter_wallet_id = other, own
        row.amount, row.counter_amount = other_amount, value
    else:
        row.counter_wallet_id, row.counter_amount = other, other_amount
    row.kind = "transfer"


def _complete_transfer(row: Row) -> None:
    """Una transferencia a la que le faltaba un lado (orden P2P sin la moneda local)."""
    if row.wallet_id is None:
        row.wallet_id = row.answer_wallet_id
    elif row.counter_wallet_id is None:
        row.counter_wallet_id = row.answer_wallet_id
    if row.amount is None:
        row.amount = row.answer_amount
    elif row.counter_amount is None:
        row.counter_amount = row.answer_amount


def apply_answer(row: Row, context: MatchContext) -> None:
    if row.answer_category:
        row.category = row.answer_category
    if row.kind == "transfer":
        _complete_transfer(row)
        return
    row.wallet_id = row.wallet_id or (row.answer_wallet_id if row.answer_action != "transfer" else None)
    if row.answer_action in ("income", "expense"):
        row.kind = row.answer_action
    elif row.answer_action == "transfer" and row.answer_wallet_id:
        _as_transfer(row, context)


def find_rule(row: Row, rules: list[Rule]) -> Rule | None:
    pattern = text_pattern(row.label)
    return next((r for r in rules if (r.source, r.kind, r.pattern) == (row.source, row.kind, pattern)), None)


def apply_rules(rows: list[Row], context: MatchContext) -> None:
    """Las reglas valen como respuesta en las filas que nadie respondió."""
    for row in rows:
        if row.answer_action or row.kind == "transfer":
            continue
        rule = find_rule(row, context.rules)
        if rule is None:
            continue
        row.answer_action, row.answer_wallet_id = rule.action, rule.wallet_id
        row.answer_category = rule.category
        apply_answer(row, context)
