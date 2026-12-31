import uuid

from app.common.security import CurrentUser, auth_group
from app.database import DbSession
from app.modules.imports import services
from app.modules.imports.contracts.dto import CreateBatchDto
from app.modules.imports.contracts.resources import BatchResultResource, TrayResource

router = auth_group()


@router.post("/batches", response_model=BatchResultResource)
async def create(payload: CreateBatchDto, db: DbSession, user: CurrentUser) -> BatchResultResource:
    return services.add_batch(db, user.id, payload)


@router.delete("/batches/{batch_id}", response_model=TrayResource)
async def discard(batch_id: uuid.UUID, db: DbSession, user: CurrentUser) -> TrayResource:
    return services.discard_batch(db, user.id, batch_id)


@router.post("/batches/{batch_id}/undo", response_model=TrayResource)
async def undo(batch_id: uuid.UUID, db: DbSession, user: CurrentUser) -> TrayResource:
    return services.undo_batch(db, user.id, batch_id)
