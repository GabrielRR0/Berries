"""«Cuadra tu saldo»: el usuario dice cuánto tiene y la diferencia queda como un ajuste sin
clasificar. Hay uno solo por billetera: al cuadrar de nuevo se recalcula, así lo que se registre
después achica el ajuste en vez de sumar otro."""

# ---------- Importaciones ----------
import uuid
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.transactions.models.transaction_model import Transaction
from app.modules.transactions.services.ledger.transaction_create import create_transaction, warm_reference_rates
from app.modules.transactions.services.ledger.transaction_delete import delete_transaction
from app.modules.transactions.utils.import_key import lock_user_for_import
from app.modules.wallets import Wallet, get_wallet_owned_by_user

# ---------- Constantes ----------
# Los totales de Análisis y de Movimientos no cuentan este origen (tampoco las transferencias).
ADJUSTMENT_SOURCE = "adjustment"
ADJUSTMENT_CATEGORY = "Ajuste de saldo"
ADJUSTMENT_DETAIL = "Diferencia sin clasificar al cuadrar el saldo"


# ---------- Funciones ----------
def _previous(db: Session, user_id: uuid.UUID, wallet_id: uuid.UUID) -> list[Transaction]:
    query = select(Transaction).where(
        Transaction.user_id == user_id, Transaction.wallet_id == wallet_id, Transaction.source == ADJUSTMENT_SOURCE
    )
    return list(db.scalars(query))


def set_real_balance(db: Session, user_id: uuid.UUID, wallet_id: uuid.UUID, balance: Decimal) -> None:
    get_wallet_owned_by_user(db, wallet_id, user_id)
    # Las tasas se guardan con su propio commit: van antes de tocar el saldo.
    warm_reference_rates(db, user_id, [wallet_id])
    # Dos toques seguidos quedan en fila: el segundo ya ve el saldo cuadrado.
    lock_user_for_import(db, user_id)
    wallet = db.get(Wallet, wallet_id, populate_existing=True)
    previous = _previous(db, user_id, wallet_id)
    signed = sum((tx.amount if tx.type == "income" else -tx.amount for tx in previous), Decimal("0"))
    total = signed + balance - wallet.balance
    if balance == wallet.balance:
        db.rollback()
        return
    try:
        for tx in previous:
            delete_transaction(db, tx.id, user_id, commit=False)
            db.flush()
        if total:
            create_transaction(
                db, user_id, wallet_id, "income" if total > 0 else "expense", abs(total), ADJUSTMENT_CATEGORY,
                description=ADJUSTMENT_DETAIL, source=ADJUSTMENT_SOURCE, commit=False,
            )
        db.commit()
    except Exception:
        db.rollback()
        raise
