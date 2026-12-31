"""Juntar las distintas formas de escribir un banco, y limpiar lo que escribe el usuario."""

# ---------- Importaciones ----------
import re
import unicodedata

# ---------- Constantes ----------
# nombre -> otras formas de escribirlo (ya normalizadas).
KNOWN_BANKS = {
    "Banco de Venezuela": {"bdv", "venezuela", "banco de venezuela"},
    "Banesco": {"banesco"},
    "Mercantil": {"mercantil", "banco mercantil"},
    "BBVA Provincial": {"provincial", "bbva", "bbva provincial", "banco provincial"},
    "BNC": {"bnc", "banco nacional de credito"},
    "Bancamiga": {"bancamiga"},
    "Facebank": {"facebank", "face bank"},
    "Zelle": {"zelle"},
    "Zinli": {"zinli"},
    "Binance": {"binance"},
    "PayPal": {"paypal", "pay pal"},
    "Wise": {"wise"},
    "Bancolombia": {"bancolombia"},
    "Nequi": {"nequi"},
}


# ---------- Funciones ----------
def clean_text(value: str) -> str:
    """Sin caracteres de control ni invisibles (también se imprime en la terminal)."""
    visible = "".join(c for c in value if unicodedata.category(c)[0] != "C" or c in " \n")
    return " ".join(visible.split())


def normalize_bank(name: str) -> tuple[str, str]:
    """(clave para juntar pedidos, nombre para mostrar)."""
    shown = clean_text(name)[:60]
    plain = unicodedata.normalize("NFKD", shown).encode("ascii", "ignore").decode().lower()
    key = " ".join(re.sub(r"[^a-z0-9]+", " ", plain).split())
    for known, aliases in KNOWN_BANKS.items():
        if key in aliases:
            return known.lower(), known
    return (key or shown.lower())[:60], shown
