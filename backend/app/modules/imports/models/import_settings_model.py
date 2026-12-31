"""Los ajustes de importación de un usuario. Sin fila = lo recomendado."""

import uuid
from datetime import date

from sqlalchemy import Date, ForeignKey, Integer, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class ImportSettings(Base):
    __tablename__ = "import_settings"

    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), primary_key=True)
    # None = todo lo que traiga el archivo.
    since_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    match_days: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    # Tipos que no se traen, separados por coma.
    skip_groups: Mapped[str] = mapped_column(String(100), nullable=False, default="")
