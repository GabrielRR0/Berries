"""Los movimientos guardados antes de tener columna propia llevan su número en la descripción:
«Referencia 123», «Ref. 123» u «Orden P2P 123». Aquí se lee de ese texto."""

import re

_NUMBER = re.compile(r"(?:Referencia|Ref\.|Orden P2P)\s+(\d{4,80})(?!\d)")


def reference_in_text(description: str | None) -> str | None:
    found = _NUMBER.search(description or "")
    return found.group(1) if found else None
