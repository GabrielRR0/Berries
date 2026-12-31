# Banco de Venezuela (PDF)

Entrada: `parseBdvStatement` en [index.ts](index.ts). Se lee en este orden:

| Archivo | Qué hace |
|---|---|
| `detect.ts` | ¿Es un PDF de BDV? |
| `movements.ts` | Lee las filas de la tabla por posición |
| `balance/` | Sigue el saldo fila por fila; `rows.ts` arma cada movimiento |
| `checks/` | Compara lo leído con la cabecera; `summary.ts` la lee |
| `shared/types.ts` | Tipos |
| `specs/` | Pruebas |
