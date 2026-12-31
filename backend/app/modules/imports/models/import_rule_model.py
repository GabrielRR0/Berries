"""Una respuesta recordada: «cuando llegue algo así, hazlo así». El texto se compara tal cual
(sin expresiones regulares)."""

import uuid

from sqlalchemy import String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.common.crypto import EncryptedString
from app.database import Base
from app.database.column_types import CreatedAt, UserFk, UuidPk


class ImportRule(Base):
    __tablename__ = "import_rules"

    id: Mapped[UuidPk]
    user_id: Mapped[UserFk]
    source: Mapped[str] = mapped_column(String(20), nullable=False)
    kind: Mapped[str] = mapped_column(String(10), nullable=False)
    pattern: Mapped[str] = mapped_column(EncryptedString, nullable=False)
    action: Mapped[str] = mapped_column(String(10), nullable=False)
    wallet_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    category: Mapped[str | None] = mapped_column(EncryptedString, nullable=True)
    created_at: Mapped[CreatedAt]
