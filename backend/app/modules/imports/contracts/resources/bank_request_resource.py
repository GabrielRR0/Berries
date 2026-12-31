import uuid
from datetime import datetime

from pydantic import BaseModel


class BankRequestResource(BaseModel):
    id: uuid.UUID
    bank_name: str
    status: str
    # Cuántas personas más lo pidieron (nunca qué escribieron).
    others: int
    created_at: datetime
