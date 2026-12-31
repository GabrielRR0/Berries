"""El motor de cruce, sin base de datos. Todos los datos son inventados."""

import uuid
from datetime import date
from decimal import Decimal

from app.modules.imports.services.matching import MatchContext, Registered, Row, Rule, cross_match, text_pattern

USDT, BDV, ZINLI, FACEBANK = (uuid.uuid4() for _ in range(4))
CURRENCIES = {USDT: "USDT", BDV: "VEF", ZINLI: "USD", FACEBANK: "USD"}
DAY = date(2026, 11, 5)


def _row(**changes):
    data = {
        "id": uuid.uuid4(), "source": "bdv_statement", "line": 1, "kind": "income", "group": "bank_income",
        "wallet_id": BDV, "counter_wallet_id": None, "amount": Decimal("1000"), "counter_amount": None,
        "occurred_on": DAY, "label": "PAGO MOVIL 0412 recibido", "import_key": uuid.uuid4().hex,
    }
    return Row(**{**data, **changes})


def _sale(**changes):
    data = {
        "source": "binance_c2c", "kind": "transfer", "group": "p2p_orders", "wallet_id": USDT,
        "counter_wallet_id": BDV, "amount": Decimal("2"), "counter_amount": Decimal("1000"), "label": "Venta de USDT",
    }
    return _row(**{**data, **changes})


def _match(rows, **context):
    return cross_match(rows, MatchContext(currencies=CURRENCIES, **context))


def test_a_p2p_sale_absorbs_the_bank_credit_of_the_same_amount():
    sale, credit = _sale(), _row(amount=Decimal("1000.01"))
    verdicts = _match([credit, sale])
    assert verdicts[sale.id].status == "ready"
    assert verdicts[credit.id].status == "matched"
    assert verdicts[credit.id].matched_item_id == sale.id
    assert sale.counter_amount == Decimal("1000.01")


def test_a_purchase_absorbs_the_payment_and_takes_the_bank_wallet():
    purchase = _sale(wallet_id=FACEBANK, counter_wallet_id=USDT, amount=Decimal("150"), counter_amount=Decimal("147"))
    payment = _row(source="zinli_statement", kind="expense", group="wallet_send", wallet_id=ZINLI, amount=Decimal("150"))
    verdicts = _match([purchase, payment])
    assert verdicts[payment.id].status == "matched"
    assert purchase.wallet_id == ZINLI


def test_the_same_day_wins_over_the_next_day():
    early = _sale(line=1, occurred_on=date(2026, 11, 4))
    exact = _sale(line=2)
    credit = _row()
    verdicts = _match([early, exact, credit])
    assert verdicts[credit.id].matched_item_id == exact.id


def test_two_days_apart_or_another_amount_do_not_match():
    sale = _sale(occurred_on=date(2026, 11, 3))
    late, other = _row(), _row(amount=Decimal("999"), occurred_on=date(2026, 11, 3))
    verdicts = _match([sale, late, other])
    assert verdicts[late.id].status == "needs_info"
    assert verdicts[other.id].status == "needs_info"


def test_with_two_equal_credits_one_is_left_to_explain_and_it_says_so():
    sale, first, second = _sale(), _row(line=1), _row(line=2)
    verdicts = _match([sale, first, second])
    assert "varios" in verdicts[first.id].reason
    assert verdicts[second.id].status == "needs_info"


def test_an_unexplained_credit_is_never_ready_on_its_own():
    credit = _row()
    assert _match([credit])[credit.id].status == "needs_info"


def test_a_bank_expense_is_ready():
    expense = _row(kind="expense", group="bank_expense")
    assert _match([expense])[expense.id].status == "ready"


def test_a_credit_already_registered_as_half_of_a_transfer_is_not_repeated():
    credit = _row()
    history = [Registered(BDV, "income", Decimal("1000"), DAY, is_transfer=True)]
    assert _match([credit], registered=history)[credit.id].status == "registered"


def test_an_equal_manual_movement_is_asked_about_and_can_be_kept():
    history = [Registered(BDV, "expense", Decimal("1000"), DAY, is_transfer=False)]
    expense = _row(kind="expense", group="bank_expense")
    assert _match([expense], registered=history)[expense.id].status == "possible_duplicate"
    kept = _row(kind="expense", group="bank_expense", keep_anyway=True)
    assert _match([kept], registered=history)[kept.id].status == "ready"


def test_each_registered_movement_explains_only_one_row():
    history = [Registered(BDV, "expense", Decimal("1000"), DAY, is_transfer=False)]
    rows = [_row(line=n, kind="expense", group="bank_expense") for n in (1, 2)]
    verdicts = _match(rows, registered=history)
    assert [verdicts[row.id].status for row in rows] == ["possible_duplicate", "ready"]


def test_a_movement_does_not_explain_another_row_of_the_file_it_came_from():
    history = [Registered(BDV, "expense", Decimal("1000"), DAY, False, frozenset({"bdv_statement"}))]
    expense = _row(kind="expense", group="bank_expense")
    assert _match([expense], registered=history)[expense.id].status == "ready"


def test_a_sale_whose_money_was_registered_as_income_is_not_saved_twice():
    history = [Registered(BDV, "income", Decimal("1000"), DAY, False, frozenset({"bdv_statement"}))]
    sale = _sale()
    assert _match([sale], registered=history)[sale.id].status == "possible_duplicate"


def test_a_remembered_answer_turns_a_recharge_into_a_transfer():
    recharge = _row(source="zinli_statement", group="wallet_topup", wallet_id=ZINLI, amount=Decimal("40"), label="Recargaste 4432")
    rule = Rule("zinli_statement", "income", text_pattern("Recargaste 999"), "transfer", FACEBANK)
    verdicts = _match([recharge], rules=[rule])
    assert verdicts[recharge.id].status == "ready"
    assert (recharge.kind, recharge.wallet_id, recharge.counter_wallet_id) == ("transfer", FACEBANK, ZINLI)


def test_a_match_wins_over_a_remembered_answer():
    sale, credit = _sale(), _row()
    rule = Rule("bdv_statement", "income", text_pattern(credit.label), "income")
    assert _match([sale, credit], rules=[rule])[credit.id].status == "matched"


def test_between_currencies_the_other_amount_is_required():
    credit = _row(answer_action="transfer", answer_wallet_id=USDT)
    assert _match([credit])[credit.id].status == "needs_info"
    credit = _row(answer_action="transfer", answer_wallet_id=USDT, answer_amount=Decimal("2"))
    assert _match([credit])[credit.id].status == "ready"
    assert (credit.amount, credit.counter_amount) == (Decimal("2"), Decimal("1000"))


def test_an_order_without_the_local_amount_waits_for_it():
    order = _sale(source="binance_ledger", group="p2p_ledger", counter_amount=None)
    assert _match([order])[order.id].status == "needs_info"


def test_ignored_and_already_imported_rows_stay_out():
    ignored, known = _row(answer_action="ignore"), _row()
    verdicts = _match([ignored, known], registered_keys={known.import_key})
    assert (verdicts[ignored.id].status, verdicts[known.id].status) == ("discarded", "registered")


def test_completing_the_amount_keeps_what_the_rule_said():
    rule = Rule("bdv_statement", "income", text_pattern("PAGO MOVIL 1 recibido"), "transfer", USDT)
    credit = _row(answer_amount=Decimal("2"))
    assert _match([credit], rules=[rule])[credit.id].status == "ready"
    assert (credit.kind, credit.wallet_id, credit.amount) == ("transfer", USDT, Decimal("2"))


def test_keeping_a_duplicate_does_not_undo_the_answer():
    history = [Registered(FACEBANK, "expense", Decimal("40"), DAY, is_transfer=False)]
    recharge = _row(
        source="zinli_statement", group="wallet_topup", wallet_id=ZINLI, amount=Decimal("40"),
        answer_action="transfer", answer_wallet_id=FACEBANK, keep_anyway=True,
    )
    assert _match([recharge], registered=history)[recharge.id].status == "ready"
    assert recharge.kind == "transfer"


def test_settings_leave_out_old_rows_and_chosen_types():
    old = _row(kind="expense", group="bank_expense", occurred_on=date(2026, 10, 1))
    fee = _row(kind="expense", group="bank_fee")
    verdicts = _match([old, fee], since=date(2026, 11, 1), skip_groups=frozenset({"bank_fee"}))
    assert [verdicts[row.id].status for row in (old, fee)] == ["discarded", "discarded"]


def test_the_days_of_difference_can_be_changed():
    sale, late = _sale(occurred_on=date(2026, 11, 3)), _row()
    assert _match([sale, late], match_days=2)[late.id].status == "matched"
    sale, next_day = _sale(occurred_on=date(2026, 11, 4)), _row()
    assert _match([sale, next_day], match_days=0)[next_day.id].status == "needs_info"
