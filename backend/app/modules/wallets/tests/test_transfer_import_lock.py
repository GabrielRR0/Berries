"""Una transferencia importada bloquea al usuario antes de leer saldos y buscar la clave.

Un bloqueo real entre dos procesos no se reproduce con SQLite: se comprueba que se pide."""

from decimal import Decimal

from app.modules.auth import register_user
from app.modules.wallets.services.transfers import transfer_create
from app.modules.wallets.services.wallet_service import create_wallet


def test_imported_transfer_locks_the_user_and_a_manual_one_does_not(db, monkeypatch):
    user = register_user(db, "lock@example.com", "clave12345", "Ana")
    usdt = create_wallet(db, user.id, "Binance", "USDT")
    bs = create_wallet(db, user.id, "BDV", "VEF")
    usdt.balance = Decimal("50")
    db.commit()
    calls = []
    real_lock = transfer_create.lock_user_for_import
    monkeypatch.setattr(transfer_create, "lock_user_for_import", lambda db, user_id: calls.append(user_id) or real_lock(db, user_id))

    transfer_create.execute_transfer(db, user.id, usdt.id, bs.id, Decimal("1"), converted_amount=Decimal("900"))
    assert calls == []
    transfer_create.execute_transfer(db, user.id, usdt.id, bs.id, Decimal("10"), converted_amount=Decimal("9000"), import_key="e1" * 32)
    assert calls == [user.id]
