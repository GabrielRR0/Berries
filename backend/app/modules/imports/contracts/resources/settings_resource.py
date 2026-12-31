from datetime import date

from pydantic import BaseModel


class SettingsResource(BaseModel):
    since_date: date | None
    match_days: int
    skip_groups: list[str]
