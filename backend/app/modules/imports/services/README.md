# services

Entrada: `__init__.py`.

| Carpeta | Responsabilidad |
|---|---|
| `intake/` | Meter las filas de un archivo, sin lo ya conocido. |
| `matching/` | El cruce. Puro (sin base de datos): `cross_match(rows, context)`. |
| `tray/` | Recalcular, mostrar, responder, descartar y las respuestas recordadas. |
| `settings/` | Ajustes del usuario; guardarlos recalcula lo pendiente. |
| `banks/` | «Pide tu banco». |
| `confirm/` | Lo único que toca saldos: guardar por tramos y deshacer. |

## Cómo decide el cruce (`matching/engine.py`)

1. Fuera lo que el usuario descartó o ya se importó (misma huella).
2. Orden P2P de Binance + fila de banco del mismo monto (±0,01) y hasta 1 día: la fila del banco
   es la otra mitad y no se registra aparte.
3. Respuestas recordadas (texto igual sin números).
4. Movimientos que ya están en el historial. Con número de operación (referencia del banco u
   orden de Binance) se busca en cualquier fecha: mismo número, monto y sentido, cerca y en la
   misma cuenta = ya está; si no, se pregunta. Sin número: transferencia = ya está; suelto = se
   pregunta.
5. Lo que queda: `ready`, o `needs_info` (un abono sin origen nunca se guarda solo).

Todo se recalcula con todas las filas juntas, así el orden en que se suben no cambia nada.

El número queda en `transactions.external_reference`. En una transferencia cada lado guarda el de
su archivo; si el del banco llega después, `tray/references.py` lo anota en su lado.
