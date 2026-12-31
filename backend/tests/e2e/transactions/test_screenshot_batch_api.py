import uuid
from decimal import Decimal


from app.modules.wallets import Wallet


def _register(client, email="ana@example.com"):
    response = client.post(
        "/api/auth/register", json={"email": email, "password": "supersecret123", "display_name": "Ana"}
    )
    return response.json()["access_token"]


def _headers(token):
    return {"Authorization": f"Bearer {token}"}


def _wallet(client, token, name, currency):
    return client.post("/api/wallets", json={"name": name, "currency": currency}, headers=_headers(token)).json()


def _fund(db, wallet_id, amount):
    wallet = db.get(Wallet, uuid.UUID(wallet_id))
    wallet.balance = Decimal(amount)
    db.commit()


def _balance(db, wallet_id):
    wallet = db.get(Wallet, uuid.UUID(wallet_id))
    db.refresh(wallet)
    return wallet.balance


def test_bulk_create_registers_every_row(client, db):
    token = _register(client)
    bs = _wallet(client, token, "BDV", "VEF")
    _fund(db, bs["id"], "100000")

    response = client.post(
        "/api/transactions/bulk",
        json={
            "items": [
                {"wallet_id": bs["id"], "type": "expense", "amount": "22848.00", "category": "Mercado", "source": "screenshot"},
                {"wallet_id": bs["id"], "type": "expense", "amount": "68.54", "category": "Comisión", "source": "screenshot"},
                {"wallet_id": bs["id"], "type": "income", "amount": "10000.00", "category": "Otros ingresos", "source": "screenshot"},
            ]
        },
        headers=_headers(token),
    )

    assert response.status_code == 201
    assert len(response.json()) == 3
    assert _balance(db, bs["id"]) == Decimal("100000") - Decimal("22848.00") - Decimal("68.54") + Decimal("10000.00")


def test_bulk_create_is_all_or_nothing(client, db):
    token = _register(client)
    other_token = _register(client, "otro@example.com")
    mine = _wallet(client, token, "BDV", "VEF")
    foreign = _wallet(client, other_token, "Ajena", "VEF")
    _fund(db, mine["id"], "1000")

    response = client.post(
        "/api/transactions/bulk",
        json={
            "items": [
                {"wallet_id": mine["id"], "type": "expense", "amount": "100", "category": "Mercado"},
                {"wallet_id": foreign["id"], "type": "expense", "amount": "50", "category": "Mercado"},
            ]
        },
        headers=_headers(token),
    )

    assert response.status_code == 400
    assert _balance(db, mine["id"]) == Decimal("1000")
    assert client.get("/api/transactions", headers=_headers(token)).json() == []


def test_pending_draft_roundtrip_and_edit(client, db):
    token = _register(client)
    bs = _wallet(client, token, "BDV", "VEF")

    created = client.post(
        "/api/transactions/drafts/bulk",
        json={
            "items": [
                {
                    "parsed_amount": "26600.00",
                    "parsed_currency": "VEF",
                    "parsed_description": "Abono recibido otr bcos",
                    "suggested_wallet_id": bs["id"],
                    "txn_type": "income",
                    "occurred_at": "2026-10-08T21:58:00Z",
                    "reference": "007608296806",
                }
            ]
        },
        headers=_headers(token),
    )

    assert created.status_code == 201
    draft = created.json()[0]
    assert draft["source"] == "screenshot"
    assert draft["status"] == "pending"
    assert draft["txn_type"] == "income"
    assert draft["reference"] == "007608296806"

    edited = client.patch(
        f"/api/transactions/drafts/{draft['id']}",
        json={"parsed_category": "Otros ingresos", "fee": "0.5"},
        headers=_headers(token),
    )

    assert edited.status_code == 200
    assert edited.json()["parsed_category"] == "Otros ingresos"
    assert Decimal(edited.json()["fee"]) == Decimal("0.5")
    assert Decimal(edited.json()["parsed_amount"]) == Decimal("26600.00")

    pending = client.get("/api/transactions/drafts", headers=_headers(token)).json()
    assert [d["id"] for d in pending] == [draft["id"]]


def test_draft_cannot_point_to_a_foreign_wallet(client):
    token = _register(client)
    other_token = _register(client, "otro@example.com")
    foreign = _wallet(client, other_token, "Ajena", "VEF")

    response = client.post(
        "/api/transactions/drafts/bulk",
        json={"items": [{"parsed_amount": "10", "suggested_wallet_id": foreign["id"]}]},
        headers=_headers(token),
    )

    assert response.status_code == 404


def test_confirm_draft_with_fee_creates_expense_and_commission(client, db):
    token = _register(client)
    bs = _wallet(client, token, "BDV", "VEF")
    _fund(db, bs["id"], "50000")
    draft = client.post(
        "/api/transactions/drafts/bulk",
        json={
            "items": [
                {"parsed_amount": "22848", "parsed_currency": "VEF", "txn_type": "expense", "occurred_at": "2026-10-08T22:25:00Z"}
            ]
        },
        headers=_headers(token),
    ).json()[0]

    response = client.post(
        f"/api/transactions/drafts/{draft['id']}/confirm",
        json={
            "wallet_id": bs["id"],
            "type": "expense",
            "final_amount": "22848",
            "final_category": "Mercado",
            "fee": "68.54",
        },
        headers=_headers(token),
    )

    assert response.status_code == 200
    assert response.json()["occurred_at"].startswith("2026-10-08T22:25")
    assert _balance(db, bs["id"]) == Decimal("50000") - Decimal("22848") - Decimal("68.54")
    categories = sorted(t["category"] for t in client.get("/api/transactions", headers=_headers(token)).json())
    assert categories == ["Comisión", "Mercado"]


def test_confirm_pending_income_as_transfer_completes_the_usdt_side(client, db):
    token = _register(client)
    usdt = _wallet(client, token, "Binance", "USDT")
    bs = _wallet(client, token, "BDV", "VEF")
    _fund(db, usdt["id"], "100")
    draft = client.post(
        "/api/transactions/drafts/bulk",
        json={
            "items": [
                {
                    "parsed_amount": "26600",
                    "parsed_currency": "VEF",
                    "suggested_wallet_id": bs["id"],
                    "txn_type": "income",
                    "occurred_at": "2026-10-08T21:58:00Z",
                }
            ]
        },
        headers=_headers(token),
    ).json()[0]

    response = client.post(
        f"/api/transactions/drafts/{draft['id']}/confirm-transfer",
        json={"from_wallet_id": usdt["id"], "sent_amount": "26.42", "fee": "0.06"},
        headers=_headers(token),
    )

    assert response.status_code == 200
    assert response.json()["status"] == "confirmed"
    assert _balance(db, usdt["id"]) == Decimal("100") - Decimal("26.42") - Decimal("0.06")
    assert _balance(db, bs["id"]) == Decimal("26600")
    assert client.get("/api/transactions/drafts", headers=_headers(token)).json() == []


def test_confirm_as_transfer_rejects_insufficient_balance_and_keeps_draft_pending(client, db):
    token = _register(client)
    usdt = _wallet(client, token, "Binance", "USDT")
    bs = _wallet(client, token, "BDV", "VEF")
    draft = client.post(
        "/api/transactions/drafts/bulk",
        json={"items": [{"parsed_amount": "26600", "parsed_currency": "VEF", "suggested_wallet_id": bs["id"]}]},
        headers=_headers(token),
    ).json()[0]

    response = client.post(
        f"/api/transactions/drafts/{draft['id']}/confirm-transfer",
        json={"from_wallet_id": usdt["id"], "sent_amount": "26.42"},
        headers=_headers(token),
    )

    assert response.status_code == 400
    pending = client.get("/api/transactions/drafts", headers=_headers(token)).json()
    assert [d["id"] for d in pending] == [draft["id"]]


def test_confirm_as_transfer_without_destination_is_rejected(client, db):
    token = _register(client)
    usdt = _wallet(client, token, "Binance", "USDT")
    _fund(db, usdt["id"], "100")
    draft = client.post(
        "/api/transactions/drafts/bulk",
        json={"items": [{"parsed_amount": "26600", "parsed_currency": "VEF"}]},
        headers=_headers(token),
    ).json()[0]

    response = client.post(
        f"/api/transactions/drafts/{draft['id']}/confirm-transfer",
        json={"from_wallet_id": usdt["id"], "sent_amount": "26.42"},
        headers=_headers(token),
    )

    assert response.status_code == 404


def test_duplicates_endpoint_finds_movements_registered_with_the_same_key(client, db):
    token = _register(client)
    bs = _wallet(client, token, "BDV", "VEF")
    _fund(db, bs["id"], "100000")
    key = "a" * 64

    client.post(
        "/api/transactions/bulk",
        json={
            "items": [
                {"wallet_id": bs["id"], "type": "expense", "amount": "22848", "category": "Mercado", "import_key": key},
                {"wallet_id": bs["id"], "type": "expense", "amount": "9000", "category": "Mercado"},
            ]
        },
        headers=_headers(token),
    )

    response = client.post(
        "/api/transactions/duplicates",
        json={"keys": [key, "b" * 64]},
        headers=_headers(token),
    )

    assert response.status_code == 200
    assert response.json() == {"duplicates": [key], "same_reference": []}


def test_duplicate_keys_do_not_leak_between_users(client, db):
    token = _register(client)
    other_token = _register(client, "otro@example.com")
    mine = _wallet(client, token, "BDV", "VEF")
    _fund(db, mine["id"], "1000")
    key = "c" * 64
    client.post(
        "/api/transactions",
        json={"wallet_id": mine["id"], "type": "expense", "amount": "10", "category": "Mercado", "import_key": key},
        headers=_headers(token),
    )

    response = client.post("/api/transactions/duplicates", json={"keys": [key]}, headers=_headers(other_token))

    assert response.json() == {"duplicates": [], "same_reference": []}


def test_import_key_is_stored_sealed_not_in_plain_text(client, db):
    from sqlalchemy import select

    from app.modules.transactions import Transaction

    token = _register(client)
    bs = _wallet(client, token, "BDV", "VEF")
    _fund(db, bs["id"], "1000")
    key = "d" * 64
    client.post(
        "/api/transactions",
        json={"wallet_id": bs["id"], "type": "expense", "amount": "10", "category": "Mercado", "import_key": key},
        headers=_headers(token),
    )

    stored = db.scalars(select(Transaction.import_key).where(Transaction.import_key.is_not(None))).all()

    assert len(stored) == 1
    assert stored[0] != key and len(stored[0]) == 64


def test_transfer_with_import_key_and_note_is_detected_as_duplicate_and_keeps_the_note(client, db):
    token = _register(client)
    usdt = _wallet(client, token, "Binance", "USDT")
    bs = _wallet(client, token, "BDV", "VEF")
    _fund(db, usdt["id"], "100")
    key = "e" * 64

    response = client.post(
        "/api/wallets/transfer",
        json={
            "from_wallet_id": usdt["id"],
            "to_wallet_id": bs["id"],
            "amount": "26.48",
            "converted_amount": "26600",
            "import_key": key,
            "note": "Orden P2P 20000000000000000001 · Nelasurej",
        },
        headers=_headers(token),
    )

    assert response.status_code == 200
    descriptions = sorted(t["description"] for t in client.get("/api/transactions", headers=_headers(token)).json())
    assert descriptions == [
        "Transferencia a BDV · Orden P2P 20000000000000000001 · Nelasurej",
        "Transferencia desde Binance · Orden P2P 20000000000000000001 · Nelasurej",
    ]
    duplicates = client.post("/api/transactions/duplicates", json={"keys": [key]}, headers=_headers(token))
    assert duplicates.json() == {"duplicates": [key], "same_reference": []}


def test_transfer_with_an_already_registered_import_key_is_rejected_and_moves_nothing(client, db):
    token = _register(client)
    usdt = _wallet(client, token, "Binance", "USDT")
    bs = _wallet(client, token, "BDV", "VEF")
    _fund(db, usdt["id"], "100")
    payload = {
        "from_wallet_id": usdt["id"],
        "to_wallet_id": bs["id"],
        "amount": "10.94",
        "fee": "0.06",
        "converted_amount": "10927.966",
        "import_key": "f" * 64,
        # Importacion de archivo: la nota lleva todas las columnas sin campo propio (mas de 200).
        "note": "Orden P2P 20000000000000000002 · " + "Contraparte: VENDEDOR_UNO · " * 10,
    }

    first = client.post("/api/wallets/transfer", json=payload, headers=_headers(token))
    second = client.post("/api/wallets/transfer", json=payload, headers=_headers(token))

    assert first.status_code == 200
    assert second.status_code == 409
    assert _balance(db, usdt["id"]) == Decimal("100") - Decimal("11.00")
    assert _balance(db, bs["id"]) == Decimal("10927.966")


def test_bulk_with_an_already_registered_import_key_is_rejected_and_creates_nothing(client, db):
    token = _register(client)
    bs = _wallet(client, token, "BDV", "VEF")
    key = "a1" * 32
    item = {"wallet_id": bs["id"], "type": "income", "amount": "50", "category": "Sueldo", "import_key": key}
    client.post("/api/transactions/bulk", json={"items": [item]}, headers=_headers(token))

    other = {"wallet_id": bs["id"], "type": "income", "amount": "7", "category": "Sueldo"}
    response = client.post("/api/transactions/bulk", json={"items": [other, item]}, headers=_headers(token))

    assert response.status_code == 409
    assert _balance(db, bs["id"]) == Decimal("50")


def test_bulk_of_imported_movements_on_the_same_wallet_keeps_every_balance_change(client, db):
    token = _register(client)
    bs = _wallet(client, token, "BDV", "VEF")
    _fund(db, bs["id"], "100")
    items = [
        {"wallet_id": bs["id"], "type": "expense", "amount": "10", "category": "Comida", "import_key": "b1" * 32},
        {"wallet_id": bs["id"], "type": "expense", "amount": "5", "category": "Comida", "import_key": "b2" * 32},
        {"wallet_id": bs["id"], "type": "income", "amount": "1", "category": "Sueldo", "import_key": "b3" * 32},
    ]

    response = client.post("/api/transactions/bulk", json={"items": items}, headers=_headers(token))

    assert response.status_code == 201
    assert _balance(db, bs["id"]) == Decimal("86")


def test_bulk_with_the_same_import_key_twice_is_rejected_and_creates_nothing(client, db):
    token = _register(client)
    bs = _wallet(client, token, "BDV", "VEF")
    item = {"wallet_id": bs["id"], "type": "income", "amount": "50", "category": "Sueldo", "import_key": "c1" * 32}

    response = client.post("/api/transactions/bulk", json={"items": [item, item]}, headers=_headers(token))

    assert response.status_code == 409
    assert _balance(db, bs["id"]) == Decimal("0")


def test_duplicates_endpoint_finds_a_movement_by_its_operation_number(client):
    token = _register(client)
    wallet = _wallet(client, token, "BDV", "VEF")
    created = client.post(
        "/api/transactions",
        json={"wallet_id": wallet["id"], "type": "income", "amount": "1000", "category": "Otros", "external_reference": "004512"},
        headers=_headers(token),
    )
    assert created.json()["external_reference"] == "004512"

    movement = {"reference": "004512", "type": "income", "amount": "1000"}
    movements = [{**movement, "id": "same"}, {**movement, "id": "other-amount", "amount": "900"}]
    response = client.post(
        "/api/transactions/duplicates", json={"keys": [], "movements": movements}, headers=_headers(token)
    )

    assert response.json()["same_reference"] == ["same"]
