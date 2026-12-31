"""Las respuestas recordadas."""

# ---------- Importaciones ----------
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.imports.errors import ImportNotFoundError
from app.modules.imports.models import ImportRule


# ---------- Funciones ----------
def list_rules(db: Session, user_id: uuid.UUID) -> list[ImportRule]:
    query = select(ImportRule).where(ImportRule.user_id == user_id).order_by(ImportRule.created_at.desc())
    return list(db.scalars(query))


def delete_rule(db: Session, user_id: uuid.UUID, rule_id: uuid.UUID) -> None:
    rule = db.get(ImportRule, rule_id)
    if rule is None or rule.user_id != user_id:
        raise ImportNotFoundError("Esa respuesta guardada no existe.")
    db.delete(rule)
    db.commit()
