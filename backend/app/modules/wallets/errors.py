from app.common.errors import DomainError


class WalletNotFoundError(DomainError):
    status_code = 404


class InsufficientBalanceError(DomainError):
    status_code = 400


class CurrencyMismatchError(DomainError):
    status_code = 400


class DuplicateTransferImportError(DomainError):
    """Una transferencia importada (orden P2P de una captura o de un archivo) que ya se registro."""

    status_code = 409


class TransferNotFoundError(DomainError):
    status_code = 404
