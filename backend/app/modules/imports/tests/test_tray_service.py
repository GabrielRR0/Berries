"""La bandeja completa contra la base: subir, cruzar, confirmar y deshacer."""

from datetime import date, datetime, timedelta, timezone
from decimal import Decimal

import pytest
from sqlalchemy import func, select

from app.modules.auth import register_user
from app.modules.imports import services
from app.modules.imports.contracts.dto import AnswerItemsDto, CreateBatchDto
from app.modules.imports.errors import ImportNotFoundError
from app.modules.imports.models import ImportItem
from app.modules.imports.utils.account_data import delete_imports_of_user
from app.modules.transactions import Transaction, create_transaction
from app.modules.wallets import InsufficientBalanceError, create_wallet

DAY = date(2026, 11, 5)


def _user(db, email="ana@example.com"):
    return register_user(db, email, "clave12345", "Ana")


def _wallets(db, user, usdt="10"):
    wallets = {name: create_wallet(db, user.id, name, currency) for name, currency in (("usdt", "USDT"), ("bdv", "VEF"))}
    wallets["usdt"].balance = Decimal(usdt)
    db.commit()
    return wallets


def _row(key, **changes):
    moment = datetime(DAY.year, DAY.month, DAY.day, 12, tzinfo=timezone.utc)
    data = {
        "line": 1, "kind": "income", "group": "bank_income", "amount": "1000", "occurred_at": moment,
        "occurred_on": DAY, "label": "Pago recibido", "category": "Otros", "import_key": key * 8,
    }
    return {**data, **changes}


def _sale_batch(wallets):
    sale = _row(
        "sale", kind="transfer", group="p2p_orders", wallet_id=wallets["usdt"].id,
        counter_wallet_id=wallets["bdv"].id, amount="2", counter_amount="1000", label="Venta de USDT",
    )
    return CreateBatchDto(source="binance_c2c", rows=[sale])


def _bank_batch(wallets):
    credit = _row("cred", wallet_id=wallets["bdv"].id)
    spent = _row("gast", line=2, kind="expense", group="bank_expense", wallet_id=wallets["bdv"].id, amount="300")
    return CreateBatchDto(source="bdv_statement", rows=[credit, spent])


def _count(db, model):
    return db.scalar(select(func.count()).select_from(model))


def _statuses(tray):
    return sorted(item.status for item in tray.items)


@pytest.mark.parametrize("order", [(_sale_batch, _bank_batch), (_bank_batch, _sale_batch)])
def test_the_upload_order_does_not_matter_and_nothing_moves_before_confirming(db, order):
    user = _user(db)
    wallets = _wallets(db, user)
    for batch in order:
        services.add_batch(db, user.id, batch(wallets))

    assert _statuses(services.view_tray(db, user.id)) == ["matched", "ready", "ready"]
    assert _count(db, Transaction) == 0
    assert wallets["usdt"].balance == Decimal("10")

    result = services.confirm_ready(db, user.id)

    assert (result.confirmed, result.remaining) == (2, 0)
    assert (wallets["usdt"].balance, wallets["bdv"].balance) == (Decimal("8"), Decimal("700"))


def test_uploading_everything_again_creates_nothing(db):
    user = _user(db)
    wallets = _wallets(db, user)
    for batch in (_sale_batch, _bank_batch):
        services.add_batch(db, user.id, batch(wallets))
    services.confirm_ready(db, user.id)

    for batch in (_sale_batch, _bank_batch):
        assert services.add_batch(db, user.id, batch(wallets)).added == 0


def test_the_bank_file_arriving_after_saving_the_sale_is_not_repeated(db):
    user = _user(db)
    wallets = _wallets(db, user)
    services.add_batch(db, user.id, _sale_batch(wallets))
    services.confirm_ready(db, user.id)

    tray = services.add_batch(db, user.id, _bank_batch(wallets)).tray

    assert sorted(i.status for i in tray.items) == ["ready", "registered"]


def _references(db):
    rows = db.scalars(select(Transaction))
    return sorted((tx.type, tx.external_reference or "") for tx in rows)


@pytest.mark.parametrize("bank_first", [False, True])
def test_each_side_of_the_transfer_keeps_the_number_of_its_own_file(db, bank_first):
    user = _user(db)
    wallets = _wallets(db, user)
    sale, bank = _sale_batch(wallets), _bank_batch(wallets)
    sale.rows[0].reference = "ORDEN-1"
    bank.rows[0].reference, bank.rows[1].reference = "BANCO-9", "BANCO-10"
    for batch in (bank, sale) if bank_first else (sale, bank):
        services.add_batch(db, user.id, batch)
    services.confirm_ready(db, user.id)

    assert _references(db) == [("expense", "BANCO-10"), ("expense", "ORDEN-1"), ("income", "BANCO-9")]


def test_the_bank_number_is_added_to_a_sale_that_was_already_saved(db):
    user = _user(db)
    wallets = _wallets(db, user)
    sale, bank = _sale_batch(wallets), _bank_batch(wallets)
    sale.rows[0].reference, bank.rows[0].reference = "ORDEN-1", "BANCO-9"
    services.add_batch(db, user.id, sale)
    services.confirm_ready(db, user.id)
    assert _references(db) == [("expense", "ORDEN-1"), ("income", "ORDEN-1")]

    services.add_batch(db, user.id, bank)

    assert _references(db) == [("expense", "ORDEN-1"), ("income", "BANCO-9")]


@pytest.mark.parametrize("months_later, status", [(0, "registered"), (3, "possible_duplicate")])
def test_the_operation_number_finds_a_movement_already_in_the_history(db, months_later, status):
    user = _user(db)
    wallets = _wallets(db, user)
    moment = datetime(2026, 11 - months_later, 5, 12, tzinfo=timezone.utc)
    create_transaction(
        db, user.id, wallets["bdv"].id, "income", Decimal("1000"), "Otros",
        occurred_at=moment, external_reference="BANCO-9",
    )
    bank = _bank_batch(wallets)
    bank.rows[0].reference = "BANCO-9"

    result = services.add_batch(db, user.id, bank)

    assert _statuses(result.tray) == sorted([status, "ready"])


def test_undo_returns_the_balances_and_leaves_the_rows_pending(db):
    user = _user(db)
    wallets = _wallets(db, user)
    batches = [services.add_batch(db, user.id, batch(wallets)).batch_id for batch in (_sale_batch, _bank_batch)]
    services.confirm_ready(db, user.id)

    for batch_id in batches:
        tray = services.undo_batch(db, user.id, batch_id)

    assert (wallets["usdt"].balance, wallets["bdv"].balance) == (Decimal("10"), Decimal("0"))
    assert _count(db, Transaction) == 0
    assert _statuses(tray) == ["matched", "ready", "ready"]


def test_without_enough_balance_nothing_is_saved(db):
    user = _user(db)
    wallets = _wallets(db, user, usdt="1")
    for batch in (_sale_batch, _bank_batch):
        services.add_batch(db, user.id, batch(wallets))

    with pytest.raises(InsufficientBalanceError):
        services.confirm_ready(db, user.id)

    assert _count(db, Transaction) == 0


def test_a_remembered_answer_applies_to_the_next_upload(db):
    user = _user(db)
    wallets = _wallets(db, user)
    tray = services.add_batch(db, user.id, _bank_batch(wallets)).tray
    credit = next(item for item in tray.items if item.status == "needs_info")
    services.answer_items(db, user.id, AnswerItemsDto(ids=[credit.id], action="income", remember=True))

    later = CreateBatchDto(
        source="bdv_statement",
        rows=[_row("otro", wallet_id=wallets["bdv"].id, occurred_on=DAY + timedelta(days=1), amount="50")],
    )
    tray = services.add_batch(db, user.id, later).tray

    assert _statuses(tray) == ["ready", "ready", "ready"]


def test_another_user_cannot_use_my_wallets_nor_touch_my_rows(db):
    user, stranger = _user(db), _user(db, "eve@example.com")
    wallets = _wallets(db, user)
    with pytest.raises(ImportNotFoundError):
        services.add_batch(db, stranger.id, _bank_batch(wallets))
    db.rollback()

    result = services.add_batch(db, user.id, _bank_batch(wallets))
    with pytest.raises(ImportNotFoundError):
        services.answer_items(db, stranger.id, AnswerItemsDto(ids=[result.tray.items[0].id], action="ignore"))
    with pytest.raises(ImportNotFoundError):
        services.discard_batch(db, stranger.id, result.batch_id)
    assert services.view_tray(db, stranger.id).items == []


def test_deleting_the_account_removes_the_tray(db):
    user = _user(db)
    services.add_batch(db, user.id, _bank_batch(_wallets(db, user)))

    delete_imports_of_user(db, user.id)

    assert _count(db, ImportItem) == 0
