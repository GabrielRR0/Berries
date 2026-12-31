from pydantic import BaseModel


class DuplicateCheckResource(BaseModel):
    # Las claves enviadas que ya corresponden a un movimiento registrado.
    duplicates: list[str]
    # Ids de los movimientos cuyo numero de operacion ya esta registrado.
    same_reference: list[str] = []
