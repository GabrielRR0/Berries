from datetime import date

from pydantic import BaseModel, ConfigDict, Field

from app.modules.imports.contracts.enums import SkippableGroup


class UpdateSettingsDto(BaseModel):
    model_config = ConfigDict(extra="forbid")

    since_date: date | None = None
    match_days: int = Field(default=1, ge=0, le=3)
    skip_groups: list[SkippableGroup] = Field(default_factory=list, max_length=10)
