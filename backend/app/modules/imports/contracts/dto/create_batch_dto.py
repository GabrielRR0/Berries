"""Las filas que el navegador leyó de un archivo. No se confía en él: campos desconocidos
prohibidos, listas cerradas y topes en todo. El estado lo calcula el servidor."""

# ---------- Importaciones ----------
import uuid
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.modules.imports.contracts.enums import ImportGroup, ImportKind, ImportSource

# ---------- Constantes ----------
MAX_ROWS = 500
FIRST_DATE = date(2009, 1, 1)

Amount = Annotated[Decimal, Field(gt=0, le=Decimal("1000000000000"))]
Key = Annotated[str, Field(min_length=8, max_length=128)]


# ---------- DTOs ----------
class BatchRowDto(BaseModel):
    model_config = ConfigDict(extra="forbid")

    line: int = Field(ge=0, le=1_000_000)
    kind: ImportKind
    group: ImportGroup
    wallet_id: uuid.UUID | None = None
    counter_wallet_id: uuid.UUID | None = None
    amount: Amount | None = None
    counter_amount: Amount | None = None
    fee: Decimal = Field(default=Decimal("0"), ge=0, le=Decimal("1000000000000"))
    occurred_at: datetime
    occurred_on: date
    label: str = Field(min_length=1, max_length=200)
    detail: str | None = Field(default=None, max_length=1000)
    category: str = Field(min_length=1, max_length=80)
    reference: str | None = Field(default=None, max_length=80)
    import_key: Key
    alternate_keys: list[Key] = Field(default_factory=list, max_length=5)

    @field_validator("occurred_on")
    @classmethod
    def _believable_date(cls, value: date) -> date:
        if not FIRST_DATE <= value <= datetime.now(timezone.utc).date() + timedelta(days=1):
            raise ValueError("Fecha fuera de rango")
        return value

    @model_validator(mode="after")
    def _has_an_amount(self):
        if self.amount is None and (self.kind != "transfer" or self.counter_amount is None):
            raise ValueError("Falta el monto")
        return self


class CreateBatchDto(BaseModel):
    model_config = ConfigDict(extra="forbid")

    source: ImportSource
    rows: list[BatchRowDto] = Field(min_length=1, max_length=MAX_ROWS)
