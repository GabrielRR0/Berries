import uuid

from pydantic import BaseModel, ConfigDict


class RuleResource(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    source: str
    kind: str
    pattern: str
    action: str
    wallet_id: uuid.UUID | None
    category: str | None
