import hashlib
import hmac
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.modules.auth import User


def seal_import_key(user_id: uuid.UUID, client_key: str) -> str:
    """Identificador de un movimiento importado desde una captura, para no registrarlo
    dos veces. El cliente manda un hash (SHA-256) de los datos del movimiento (billetera,
    monto, fecha, hora, referencia...); aqui se vuelve a firmar con HMAC usando la clave
    maestra y el usuario antes de guardarlo. Asi quien lea la base de datos no puede
    reconstruir montos ni fechas probando valores, y el mismo movimiento de dos usuarios
    distintos nunca coincide."""
    return hmac.new(
        settings.master_encryption_key.encode(),
        f"{user_id}:{client_key}".encode(),
        hashlib.sha256,
    ).hexdigest()


def lock_user_for_import(db: Session, user_id: uuid.UUID) -> None:
    """Bloquea la fila del usuario (SELECT ... FOR UPDATE, hasta el commit) antes de mirar si
    una clave de importacion ya existe. Se bloquea el usuario y no la billetera: la misma
    orden importada a la vez desde dos pestanas con billeteras distintas tambien queda en fila,
    y la segunda ve lo que confirmo la primera. Las escrituras manuales no lo toman."""
    db.execute(select(User.id).where(User.id == user_id).with_for_update())
