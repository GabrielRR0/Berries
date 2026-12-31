from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class CreateBankRequestDto(BaseModel):
    model_config = ConfigDict(extra="forbid")

    bank: str = Field(min_length=2, max_length=60)
    country: str = Field(min_length=2, max_length=40)
    file_format: Literal["pdf", "excel", "csv", "unknown"] = "unknown"
    note: str | None = Field(default=None, max_length=300)
