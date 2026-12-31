"""La bandeja y lo que responde cada acción sobre ella."""

import uuid
from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel


class ItemResource(BaseModel):
    id: uuid.UUID
    batch_id: uuid.UUID
    source: str
    line: int
    group: str
    # Lo que decía el archivo y lo que quedó tras el cruce.
    original_kind: str
    kind: str
    status: str
    reason: str | None
    matched_item_id: uuid.UUID | None
    wallet_id: uuid.UUID | None
    counter_wallet_id: uuid.UUID | None
    amount: Decimal | None
    counter_amount: Decimal | None
    fee: Decimal
    occurred_at: datetime
    occurred_on: date
    label: str
    detail: str | None
    category: str
    answered: bool
    # Filas con la misma clave se preguntan juntas.
    question_key: str


class BatchResource(BaseModel):
    id: uuid.UUID
    source: str
    created_at: datetime
    pending: int
    confirmed: int


class TrayResource(BaseModel):
    items: list[ItemResource]
    batches: list[BatchResource]


class BatchResultResource(BaseModel):
    batch_id: uuid.UUID | None
    added: int
    already_known: int
    tray: TrayResource


class ConfirmResultResource(BaseModel):
    confirmed: int
    remaining: int
    tray: TrayResource
