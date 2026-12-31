"""`python manage.py bank-requests:list` y `bank-requests:status <banco> <estado>`.

Berry no tiene panel de administrador: así se ve qué bancos piden y se avisa cuando uno está
listo. Consultan solo los modelos, sin cargar los services."""

# ---------- Importaciones ----------
from sqlalchemy import func, select, update

from app.database import SessionLocal, registry  # noqa: F401
from app.modules.imports.models import BankRequest
from app.modules.imports.utils.bank_names import normalize_bank

# ---------- Constantes ----------
STATUSES = {"recibido": "received", "en_camino": "in_progress", "disponible": "available"}


# ---------- Funciones ----------
def run_list() -> None:
    db = SessionLocal()
    try:
        query = (
            select(BankRequest.bank_name, BankRequest.status, func.count())
            .group_by(BankRequest.bank_name, BankRequest.status)
            .order_by(func.count().desc())
        )
        rows = db.execute(query).all()
        for name, status, votes in rows:
            print(f"{votes:>4}  {name}  ({status})")
        if not rows:
            print("Todavía nadie pidió un banco.")
    finally:
        db.close()


def run_status(bank: str, status: str) -> None:
    db = SessionLocal()
    try:
        key, name = normalize_bank(bank)
        result = db.execute(update(BankRequest).where(BankRequest.bank_key == key).values(status=STATUSES[status]))
        db.commit()
        print(f"{name}: {result.rowcount} pedidos marcados como «{status}».")
    finally:
        db.close()
