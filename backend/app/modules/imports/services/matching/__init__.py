"""ENTRADA del cruce: `cross_match(rows, context)` -> {id de fila: Verdict}.

Recorrido: respuestas del usuario -> órdenes P2P con filas de banco -> reglas recordadas ->
lo que ya está registrado -> estado final. No toca la base de datos."""

from app.modules.imports.services.matching.engine import cross_match
from app.modules.imports.services.matching.shared.text import text_pattern
from app.modules.imports.services.matching.shared.types import MatchContext, Registered, Row, Rule, Verdict

__all__ = ["MatchContext", "Registered", "Row", "Rule", "Verdict", "cross_match", "text_pattern"]
