from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field


class ReferencedMovementDto(BaseModel):
    # Id de la fila en la pantalla: se devuelve tal cual.
    id: str = Field(max_length=100)
    reference: str = Field(min_length=4, max_length=80)
    type: Literal["income", "expense"]
    amount: Decimal = Field(gt=0)


class DuplicateCheckDto(BaseModel):
    keys: list[str] = Field(max_length=300)
    movements: list[ReferencedMovementDto] = Field(default_factory=list, max_length=300)
