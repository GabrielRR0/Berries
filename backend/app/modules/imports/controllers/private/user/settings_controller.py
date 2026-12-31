from app.common.security import CurrentUser, auth_group
from app.database import DbSession
from app.modules.imports import services
from app.modules.imports.contracts.dto import UpdateSettingsDto
from app.modules.imports.contracts.resources import SettingsResource, TrayResource

router = auth_group()


@router.get("/settings", response_model=SettingsResource)
async def show(db: DbSession, user: CurrentUser) -> SettingsResource:
    return services.get_settings(db, user.id)


@router.put("/settings", response_model=TrayResource)
async def update(payload: UpdateSettingsDto, db: DbSession, user: CurrentUser) -> TrayResource:
    return services.save_settings(db, user.id, payload)
