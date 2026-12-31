# Binance: estado de cuenta

Entrada: `parseBinanceLedger` en [index.ts](index.ts). Se lee en este orden:

| Archivo | Qué hace |
|---|---|
| `columns.ts` | Nombres de las columnas |
| `entries.ts` | Lee las filas |
| `remittance.ts` | Une las dos filas de una remesa P2P |
| `row/` | Arma cada movimiento; `operations.ts` dice qué significa cada "Operación" (ahí se agregan las nuevas) |
| `shared/` | Tipos y patrones |
