"""Listas cerradas de la bandeja: lo que no esté aquí se rechaza."""

from typing import Literal

# De qué archivo salió (mismos ids que el lector del navegador).
ImportSource = Literal["binance_c2c", "binance_ledger", "generic", "bdv_statement", "zinli_statement"]
ImportKind = Literal["income", "expense", "transfer"]
# Tipo de movimiento dentro del archivo.
ImportGroup = Literal[
    "p2p_orders", "p2p_ledger", "interest", "binance_pay", "card", "remittance", "deposit_withdraw", "other",
    "internal", "income", "expense", "bank_expense", "bank_fee", "bank_income", "wallet_topup", "wallet_send",
]
# Lo único que se puede dejar de traer desde los ajustes.
SkippableGroup = Literal["interest", "binance_pay", "card", "bank_fee"]

# Respuesta del usuario sobre una fila. "keep": no es el que ya estaba, guárdala. "complete":
# aporta la billetera o el monto que faltaba sin cambiar lo respondido. "later": borra todo.
AnswerAction = Literal["keep", "complete", "ignore", "income", "expense", "transfer", "later"]

# ready: se puede guardar. needs_info: falta algo. possible_duplicate: hay algo parecido registrado.
# matched: es la otra mitad de otra fila. registered: ya estaba en Berry.
ItemStatus = Literal["ready", "needs_info", "possible_duplicate", "matched", "registered", "discarded", "confirmed"]

# Grupos de banco cuyo origen o destino el archivo no dice: hay que preguntar.
UNEXPLAINED_GROUPS = {"bank_income", "wallet_topup", "wallet_send"}
P2P_GROUPS = {"p2p_orders", "p2p_ledger"}
BINANCE_SOURCES = {"binance_c2c", "binance_ledger"}
