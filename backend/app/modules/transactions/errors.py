from app.common.errors import DomainError


class TransactionValidationError(DomainError):
    status_code = 400


class TransactionNotFoundError(TransactionValidationError):
    """Solo al borrar: crear o editar un movimiento ajeno sigue respondiendo 400 (así
    funcionaba antes de tener errores con código propio)."""

    status_code = 404


class DuplicateImportError(DomainError):
    """Un movimiento importado (captura o archivo) cuya clave ya esta registrada."""

    status_code = 409


class DraftNotFoundError(DomainError):
    status_code = 404
