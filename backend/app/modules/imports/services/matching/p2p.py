"""Una orden P2P de Binance y la fila del banco donde se movió la otra moneda son lo mismo:
la fila del banco se absorbe en la orden."""

# ---------- Importaciones ----------
import uuid

from app.modules.imports.contracts.enums import BINANCE_SOURCES, P2P_GROUPS
from app.modules.imports.services.matching.shared.text import days_between, same_amount
from app.modules.imports.services.matching.shared.types import MatchContext, Row, Verdict


# ---------- Funciones ----------
def _is_order(row: Row) -> bool:
    return row.source in BINANCE_SOURCES and row.group in P2P_GROUPS and row.kind == "transfer"


def _is_bank_leg(row: Row) -> bool:
    # keep_anyway es «es otra cosa, guárdala»: no se empareja.
    return row.source not in BINANCE_SOURCES and row.kind != "transfer" and not row.keep_anyway


def _fits(order: Row, leg: Row, context: MatchContext) -> bool:
    """Un abono del banco es lo que llegó al vender; un cargo, lo que salió al comprar."""
    incoming = leg.kind == "income"
    wallet = order.counter_wallet_id if incoming else order.wallet_id
    amount = order.counter_amount if incoming else order.amount
    return (
        context.currencies.get(leg.wallet_id) is not None
        and (wallet is None or context.currencies.get(wallet) == context.currencies.get(leg.wallet_id))
        and same_amount(amount, leg.amount)
    )


def _adopt_bank_side(order: Row, leg: Row) -> None:
    """El estado de cuenta del banco manda en su lado: billetera y monto exacto (Binance trae
    más decimales que el banco, y el saldo quedaría corrido por céntimos)."""
    if leg.kind == "income":
        order.counter_wallet_id, order.counter_amount = leg.wallet_id, leg.amount
        order.reference_in = leg.reference or order.reference_in
    else:
        order.wallet_id, order.amount = leg.wallet_id, leg.amount
        order.reference_out = leg.reference or order.reference_out


def _pair(order: Row, leg: Row, candidates: int, verdicts: dict[uuid.UUID, Verdict]) -> None:
    _adopt_bank_side(order, leg)
    note = " Había varios del mismo monto: revisa que sea el correcto." if candidates > 1 else ""
    verdicts[leg.id] = Verdict("matched", f"Es la otra mitad de: {order.label}.{note}", order.id)


def match_p2p(rows: list[Row], context: MatchContext) -> dict[uuid.UUID, Verdict]:
    """Primero las que coinciden el mismo día y después las de un día de diferencia, para que
    una orden no se quede con el abono que era exacto de otra."""
    orders = sorted((r for r in rows if _is_order(r)), key=lambda r: (r.occurred_on, r.line))
    legs = sorted((r for r in rows if _is_bank_leg(r)), key=lambda r: (r.occurred_on, r.line))
    verdicts: dict[uuid.UUID, Verdict] = {}
    done: set[uuid.UUID] = set()
    for distance in range(context.match_days + 1):
        for order in orders:
            if order.id in done:
                continue
            candidates = [
                leg for leg in legs
                if leg.id not in verdicts
                and days_between(leg.occurred_on, order.occurred_on) == distance
                and _fits(order, leg, context)
            ]
            if candidates:
                _pair(order, candidates[0], len(candidates), verdicts)
                done.add(order.id)
    return verdicts
