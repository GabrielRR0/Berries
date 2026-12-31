"""Un envío de filas: un archivo leído en el navegador."""

from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base
from app.database.column_types import CreatedAt, UserFk, UuidPk


class ImportBatch(Base):
    __tablename__ = "import_batches"

    id: Mapped[UuidPk]
    user_id: Mapped[UserFk]
    source: Mapped[str] = mapped_column(String(20), nullable=False)
    created_at: Mapped[CreatedAt]
