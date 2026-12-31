"""«Pide tu banco» y los ajustes de importación."""

from datetime import date

import pytest

from app.modules.auth import register_user
from app.modules.imports import services
from app.modules.imports.contracts.dto import CreateBankRequestDto, UpdateSettingsDto
from app.modules.imports.errors import ImportLimitError
from app.modules.imports.utils.bank_names import normalize_bank


def _user(db, email):
    return register_user(db, email, "clave12345", "Ana")


def _ask(db, user, bank):
    return services.create_bank_request(db, user.id, CreateBankRequestDto(bank=bank, country="Venezuela"))


def test_different_spellings_are_the_same_bank():
    assert normalize_bank(" BDV ") == normalize_bank("Banco de Venezuela")
    assert normalize_bank("Mi\u202e Banco\x07") == ("mi banco", "Mi Banco")


def test_each_person_counts_once_and_sees_how_many_others_asked(db):
    ana, bob = _user(db, "ana@example.com"), _user(db, "bob@example.com")
    first = _ask(db, ana, "BDV")
    assert first.others == 0

    assert _ask(db, ana, "Banco de Venezuela").id == first.id
    assert _ask(db, bob, "venezuela").others == 1
    assert len(services.list_bank_requests(db, ana.id)) == 1


def test_five_requests_a_day(db):
    user = _user(db, "ana@example.com")
    for number in range(5):
        _ask(db, user, f"Banco {number}")
    with pytest.raises(ImportLimitError):
        _ask(db, user, "Banco 6")


def test_settings_start_recommended_and_are_remembered(db):
    user = _user(db, "ana@example.com")
    assert services.get_settings(db, user.id).match_days == 1

    services.save_settings(db, user.id, UpdateSettingsDto(since_date=date(2026, 11, 1), match_days=3, skip_groups=["interest"]))

    saved = services.get_settings(db, user.id)
    assert (saved.since_date, saved.match_days, saved.skip_groups) == (date(2026, 11, 1), 3, ["interest"])
