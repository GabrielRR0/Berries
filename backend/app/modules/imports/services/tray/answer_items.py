"""Guardar la respuesta a una o varias filas y, si se pide, recordarla."""

# ---------- Importaciones ----------
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.imports.contracts.dto import AnswerItemsDto
from app.modules.imports.contracts.resources import TrayResource
from app.modules.imports.errors import ImportNotFoundError, ImportValidationError
from app.modules.imports.models import ImportItem, ImportRule
from app.modules.imports.services.matching import text_pattern
from app.modules.imports.services.tray.context import wallet_currencies
from app.modules.imports.services.tray.view import refreshed

# ---------- Constantes ----------
REMEMBERED = {"income", "expense", "transfer", "ignore"}


# ---------- Funciones ----------
def _owned_items(db: Session, user_id: uuid.UUID, ids: list[uuid.UUID]) -> list[ImportItem]:
    query = select(ImportItem).where(ImportItem.user_id == user_id, ImportItem.id.in_(ids))
    items = list(db.scalars(query))
    if len(items) != len(set(ids)):
        raise ImportNotFoundError("Alguna de las filas no existe.")
    if any(item.status == "confirmed" for item in items):
        raise ImportValidationError("Alguna de las filas ya está guardada.")
    return items


def _validate(db: Session, user_id: uuid.UUID, dto: AnswerItemsDto) -> None:
    if dto.wallet_id and dto.wallet_id not in wallet_currencies(db, user_id):
        raise ImportNotFoundError("Esa billetera no existe.")
    if dto.action == "transfer" and dto.wallet_id is None:
        raise ImportValidationError("Falta elegir la otra billetera.")
    if dto.amount is not None and len(dto.ids) > 1:
        raise ImportValidationError("El monto se escribe fila por fila.")


def _store(item: ImportItem, dto: AnswerItemsDto) -> None:
    if dto.action == "later":
        item.answer_action = item.answer_wallet_id = item.answer_amount = item.answer_category = None
        item.keep_anyway = False
        return
    if dto.action == "keep":
        item.keep_anyway = True
        return
    if dto.action == "complete":
        item.answer_wallet_id = dto.wallet_id or item.answer_wallet_id
        item.answer_amount = dto.amount or item.answer_amount
        return
    item.answer_action = dto.action
    item.answer_wallet_id = dto.wallet_id
    item.answer_amount = dto.amount
    item.answer_category = dto.category


def _remember(db: Session, user_id: uuid.UUID, items: list[ImportItem], dto: AnswerItemsDto) -> None:
    """Una regla por cada tipo de texto distinto; la nueva reemplaza a la anterior."""
    keys = {(i.source, i.kind, text_pattern(i.label)) for i in items if i.kind != "transfer"}
    existing = list(db.scalars(select(ImportRule).where(ImportRule.user_id == user_id)))
    for source, kind, pattern in keys:
        for rule in existing:
            if (rule.source, rule.kind, rule.pattern) == (source, kind, pattern):
                db.delete(rule)
        db.add(
            ImportRule(
                user_id=user_id, source=source, kind=kind, pattern=pattern, action=dto.action,
                wallet_id=dto.wallet_id, category=dto.category,
            )
        )


def answer_items(db: Session, user_id: uuid.UUID, dto: AnswerItemsDto) -> TrayResource:
    items = _owned_items(db, user_id, dto.ids)
    _validate(db, user_id, dto)
    for item in items:
        _store(item, dto)
    if dto.remember and dto.action in REMEMBERED:
        _remember(db, user_id, items, dto)
    return refreshed(db, user_id)
