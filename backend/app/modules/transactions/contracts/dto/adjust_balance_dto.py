from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field


class AdjustBalanceDto(BaseModel):
    model_config = ConfigDict(extra="forbid")

    # Lo que la cuenta tiene de verdad hoy. La diferencia la calcula el servidor.
    balance: Decimal = Field(ge=0, le=Decimal("1000000000000"))
