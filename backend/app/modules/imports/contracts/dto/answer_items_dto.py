import uuid
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field

from app.modules.imports.contracts.enums import AnswerAction


class AnswerItemsDto(BaseModel):
    model_config = ConfigDict(extra="forbid")

    ids: list[uuid.UUID] = Field(min_length=1, max_length=1000)
    action: AnswerAction
    # La otra billetera (solo para "transfer" o para completar una orden P2P).
    wallet_id: uuid.UUID | None = None
    # El monto del otro lado, cuando el archivo no lo trae.
    amount: Decimal | None = Field(default=None, gt=0, le=Decimal("1000000000000"))
    category: str | None = Field(default=None, min_length=1, max_length=80)
    remember: bool = False
