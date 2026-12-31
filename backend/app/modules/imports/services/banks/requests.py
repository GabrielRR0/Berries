"""Guardar y listar los pedidos de un usuario."""

# ---------- Importaciones ----------
import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.modules.imports.contracts.dto import CreateBankRequestDto
from app.modules.imports.contracts.resources import BankRequestResource
from app.modules.imports.errors import ImportLimitError, ImportValidationError
from app.modules.imports.models import BankRequest
from app.modules.imports.utils.bank_names import clean_text, normalize_bank

# ---------- Constantes ----------
PER_DAY = 5


# ---------- Funciones ----------
def _resource(db: Session, request: BankRequest) -> BankRequestResource:
    others = db.scalar(
        select(func.count())
        .select_from(BankRequest)
        .where(BankRequest.bank_key == request.bank_key, BankRequest.user_id != request.user_id)
    )
    return BankRequestResource(
        id=request.id, bank_name=request.bank_name, status=request.status, others=others,
        created_at=request.created_at,
    )


def _check_daily_limit(db: Session, user_id: uuid.UUID) -> None:
    since = datetime.now(timezone.utc) - timedelta(days=1)
    query = select(func.count()).select_from(BankRequest).where(
        BankRequest.user_id == user_id, BankRequest.created_at >= since
    )
    if db.scalar(query) >= PER_DAY:
        raise ImportLimitError("Ya pediste varios bancos hoy. Vuelve a intentarlo mañana.")


def create_bank_request(db: Session, user_id: uuid.UUID, dto: CreateBankRequestDto) -> BankRequestResource:
    key, name = normalize_bank(dto.bank)
    if not key:
        raise ImportValidationError("Escribe el nombre de tu banco.")
    existing = db.scalar(select(BankRequest).where(BankRequest.user_id == user_id, BankRequest.bank_key == key))
    if existing:
        return _resource(db, existing)
    _check_daily_limit(db, user_id)
    request = BankRequest(
        user_id=user_id, bank_key=key, bank_name=name, country=clean_text(dto.country),
        file_format=dto.file_format, note=clean_text(dto.note or "") or None,
    )
    db.add(request)
    db.commit()
    db.refresh(request)
    return _resource(db, request)


def list_bank_requests(db: Session, user_id: uuid.UUID) -> list[BankRequestResource]:
    query = select(BankRequest).where(BankRequest.user_id == user_id).order_by(BankRequest.created_at.desc())
    return [_resource(db, request) for request in db.scalars(query)]
