from app.common.errors import DomainError


class ImportNotFoundError(DomainError):
    status_code = 404


class ImportValidationError(DomainError):
    status_code = 400


class ImportLimitError(DomainError):
    status_code = 409
