from app.common.security import CurrentUser, auth_group
from app.database import DbSession
from app.modules.imports import services
from app.modules.imports.contracts.dto import CreateBankRequestDto
from app.modules.imports.contracts.resources import BankRequestResource

router = auth_group()


@router.get("/bank-requests", response_model=list[BankRequestResource])
async def index(db: DbSession, user: CurrentUser) -> list[BankRequestResource]:
    return services.list_bank_requests(db, user.id)


@router.post("/bank-requests", response_model=BankRequestResource)
async def create(payload: CreateBankRequestDto, db: DbSession, user: CurrentUser) -> BankRequestResource:
    return services.create_bank_request(db, user.id, payload)
