"""Una fila pendiente (o ya confirmada) de la bandeja.

Las billeteras no son claves foráneas a propósito: una fila pendiente no debe impedir borrar
una billetera. Se comprueba que sean del usuario al recibirlas y al calcular su estado."""

import uuid
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import Boolean, Date, DateTime, ForeignKey, Integer, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.common.crypto import EncryptedDecimal, EncryptedString
from app.database import Base
from app.database.column_types import CreatedAt, UserFk, UuidPk


class ImportItem(Base):
    __tablename__ = "import_items"

    id: Mapped[UuidPk]
    user_id: Mapped[UserFk]
    batch_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("import_batches.id"), nullable=False, index=True
    )

    # ---------- Lo que trae el archivo ----------
    source: Mapped[str] = mapped_column(String(20), nullable=False)
    line: Mapped[int] = mapped_column(Integer, nullable=False)
    kind: Mapped[str] = mapped_column(String(10), nullable=False)
    row_group: Mapped[str] = mapped_column(String(20), nullable=False)
    # Gasto / ingreso: su billetera. Transferencia: de donde sale; counter es a donde llega.
    wallet_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    counter_wallet_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    amount: Mapped[Decimal | None] = mapped_column(EncryptedDecimal, nullable=True)
    counter_amount: Mapped[Decimal | None] = mapped_column(EncryptedDecimal, nullable=True)
    fee: Mapped[Decimal] = mapped_column(EncryptedDecimal, nullable=False, default=Decimal("0"))
    occurred_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    occurred_on: Mapped[date] = mapped_column(Date, nullable=False)
    label: Mapped[str] = mapped_column(EncryptedString, nullable=False)
    detail: Mapped[str | None] = mapped_column(EncryptedString, nullable=True)
    category: Mapped[str] = mapped_column(EncryptedString, nullable=False)
    # Numero del banco o de Binance: pasa a Transaction.external_reference al confirmar.
    reference: Mapped[str | None] = mapped_column(EncryptedString, nullable=True)
    # Huella del navegador (cifrada, para registrar) y su firma del servidor (para buscar).
    client_key: Mapped[str] = mapped_column(EncryptedString, nullable=False)
    import_key: Mapped[str] = mapped_column(String(64), nullable=False, index=True)

    # ---------- Lo que respondio el usuario ----------
    answer_action: Mapped[str | None] = mapped_column(String(10), nullable=True)
    answer_wallet_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    answer_amount: Mapped[Decimal | None] = mapped_column(EncryptedDecimal, nullable=True)
    answer_category: Mapped[str | None] = mapped_column(EncryptedString, nullable=True)
    keep_anyway: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    # ---------- Lo que calcula el cruce ----------
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="needs_info")
    matched_item_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    reason: Mapped[str | None] = mapped_column(EncryptedString, nullable=True)
    # Movimiento o transferencia que se creo al confirmar (para deshacer).
    transaction_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    transfer_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    created_at: Mapped[CreatedAt]
