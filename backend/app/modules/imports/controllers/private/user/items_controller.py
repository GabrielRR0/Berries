from app.common.security import CurrentUser, auth_group
from app.database import DbSession
from app.modules.imports import services
from app.modules.imports.contracts.dto import AnswerItemsDto
from app.modules.imports.contracts.resources import ConfirmResultResource, TrayResource

router = auth_group()


@router.get("/tray", response_model=TrayResource)
async def tray(db: DbSession, user: CurrentUser) -> TrayResource:
    return services.view_tray(db, user.id)


@router.post("/items/answer", response_model=TrayResource)
async def answer(payload: AnswerItemsDto, db: DbSession, user: CurrentUser) -> TrayResource:
    return services.answer_items(db, user.id, payload)


@router.post("/confirm", response_model=ConfirmResultResource)
async def confirm(db: DbSession, user: CurrentUser) -> ConfirmResultResource:
    return services.confirm_ready(db, user.id)
