"""«Cuadra tu saldo»."""

from decimal import Decimal

import pytest
from sqlalchemy import select

from app.modules.auth import register_user
from app.modules.transactions import Transaction, create_transaction
from app.modules.wallets import WalletNotFoundError, create_wallet
from app.modules.transactions.services import set_real_balance


def _setup(db):
    user = register_user(db, "ana@example.com", "clave12345", "Ana")
    return user, create_wallet(db, user.id, "BDV", "VEF", Decimal("1000"))


def _adjustments(db):
    rows = db.scalars(select(Transaction).where(Transaction.source == "adjustment"))
    return [(tx.type, tx.amount) for tx in rows]


def test_the_difference_stays_as_a_single_adjustment(db):
    user, wallet = _setup(db)

    set_real_balance(db, user.id, wallet.id, Decimal("700"))
    assert wallet.balance == Decimal("700")
    assert _adjustments(db) == [("expense", Decimal("300"))]

    # Registra lo que faltaba y vuelve a cuadrar: el ajuste se achica.
    create_transaction(db, user.id, wallet.id, "expense", Decimal("250"), "Mercado")
    set_real_balance(db, user.id, wallet.id, Decimal("700"))
    assert wallet.balance == Decimal("700")
    assert _adjustments(db) == [("expense", Decimal("50"))]


def test_no_adjustment_is_left_when_it_adds_up_to_zero(db):
    user, wallet = _setup(db)
    set_real_balance(db, user.id, wallet.id, Decimal("700"))

    set_real_balance(db, user.id, wallet.id, Decimal("1000"))
    set_real_balance(db, user.id, wallet.id, Decimal("1000"))

    assert _adjustments(db) == []


def test_another_user_cannot_adjust_my_wallet(db):
    _, wallet = _setup(db)
    other = register_user(db, "eva@example.com", "clave12345", "Eva")

    with pytest.raises(WalletNotFoundError):
        set_real_balance(db, other.id, wallet.id, Decimal("5"))
