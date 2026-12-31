import pytest

from app.modules.transactions.utils.reference_text import reference_in_text


@pytest.mark.parametrize(
    "description, number",
    [
        ("PAGO MOVIL · Referencia 004512 · Importado de BDV", "004512"),
        ("Mercado · Ref. 98765432", "98765432"),
        ("Transferencia a BDV · Orden P2P 20000000000000000001 · Ana", "20000000000000000001"),
        ("Transferencia a BDV · Orden P2P · Ana", None),
        ("Cena con 1500 amigos", None),
        (None, None),
    ],
)
def test_reads_the_number_written_in_the_description(description, number):
    assert reference_in_text(description) == number
