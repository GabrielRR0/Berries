"""Un movimiento con clave de importacion bloquea al usuario antes de mirar si la clave existe.

Un bloqueo real entre dos procesos no se reproduce con SQLite: se comprueba que se pide, y en
que orden."""

from decimal import Decimal

from app.modules.auth import register_user
from app.modules.transactions.services.ledger import transaction_create
from app.modules.wallets import create_wallet


def _record_calls(monkeypatch):
    calls = []
    real_lock = transaction_create.lock_user_for_import
    real_find = transaction_create.find_existing_import_keys
    monkeypatch.setattr(
        transaction_create, "lock_user_for_import", lambda db, user_id: calls.append("lock") or real_lock(db, user_id)
    )
    monkeypatch.setattr(
        transaction_create, "find_existing_import_keys", lambda *args: calls.append("find") or real_find(*args)
    )
    return calls


def test_imported_movement_locks_the_user_before_looking_for_the_key(db, monkeypatch):
    user = register_user(db, "lock@example.com", "clave12345", "Ana")
    wallet = create_wallet(db, user.id, "BDV", "VEF")
    calls = _record_calls(monkeypatch)

    transaction_create.create_transaction(db, user.id, wallet.id, "income", Decimal("5"), "Sueldo", import_key="d1" * 32)

    assert calls == ["lock", "find"]


def test_manual_movement_takes_no_lock(db, monkeypatch):
    user = register_user(db, "lock@example.com", "clave12345", "Ana")
    wallet = create_wallet(db, user.id, "BDV", "VEF")
    calls = _record_calls(monkeypatch)

    transaction_create.create_transaction(db, user.id, wallet.id, "income", Decimal("5"), "Sueldo")

    assert calls == []
