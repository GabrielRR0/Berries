import uuid

from app.common.security import CurrentUser, auth_group
from app.database import DbSession
from app.modules.imports import services
from app.modules.imports.contracts.resources import RuleResource

router = auth_group()


@router.get("/rules", response_model=list[RuleResource])
async def index(db: DbSession, user: CurrentUser) -> list[RuleResource]:
    return services.list_rules(db, user.id)


@router.delete("/rules/{rule_id}", status_code=204)
async def destroy(rule_id: uuid.UUID, db: DbSession, user: CurrentUser) -> None:
    services.delete_rule(db, user.id, rule_id)
