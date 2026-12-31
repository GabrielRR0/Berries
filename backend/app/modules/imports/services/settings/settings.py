"""Leer y guardar los ajustes. Al guardar se vuelve a cruzar todo lo pendiente."""

# ---------- Importaciones ----------
import uuid

from sqlalchemy.orm import Session

from app.modules.imports.contracts.dto import UpdateSettingsDto
from app.modules.imports.contracts.resources import SettingsResource, TrayResource
from app.modules.imports.models import ImportSettings
from app.modules.imports.services.tray.view import refreshed


# ---------- Funciones ----------
def get_settings(db: Session, user_id: uuid.UUID) -> SettingsResource:
    stored = db.get(ImportSettings, user_id)
    if stored is None:
        return SettingsResource(since_date=None, match_days=1, skip_groups=[])
    return SettingsResource(
        since_date=stored.since_date, match_days=stored.match_days,
        skip_groups=[group for group in stored.skip_groups.split(",") if group],
    )


def save_settings(db: Session, user_id: uuid.UUID, dto: UpdateSettingsDto) -> TrayResource:
    stored = db.get(ImportSettings, user_id) or ImportSettings(user_id=user_id)
    stored.since_date = dto.since_date
    stored.match_days = dto.match_days
    stored.skip_groups = ",".join(sorted(set(dto.skip_groups)))
    db.add(stored)
    return refreshed(db, user_id)
