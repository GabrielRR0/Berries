"""Un banco que un usuario pidió. Uno por usuario y banco: pedirlo otra vez no suma."""

from sqlalchemy import String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.common.crypto import EncryptedString
from app.database import Base
from app.database.column_types import CreatedAt, UserFk, UuidPk


class BankRequest(Base):
    __tablename__ = "bank_requests"
    __table_args__ = (UniqueConstraint("user_id", "bank_key", name="uq_bank_requests_user_bank"),)

    id: Mapped[UuidPk]
    user_id: Mapped[UserFk]
    # Nombre normalizado, para juntar «BDV» con «Banco de Venezuela».
    bank_key: Mapped[str] = mapped_column(String(60), nullable=False, index=True)
    bank_name: Mapped[str] = mapped_column(String(60), nullable=False)
    country: Mapped[str] = mapped_column(String(40), nullable=False)
    file_format: Mapped[str] = mapped_column(String(10), nullable=False)
    note: Mapped[str | None] = mapped_column(EncryptedString, nullable=True)
    status: Mapped[str] = mapped_column(String(12), nullable=False, default="received")
    created_at: Mapped[CreatedAt]
