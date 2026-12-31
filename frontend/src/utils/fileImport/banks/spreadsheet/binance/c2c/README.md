# Binance: órdenes P2P

Entrada: `parseBinanceC2c` en [index.ts](index.ts). Se lee en este orden:

| Archivo | Qué hace |
|---|---|
| `columns.ts` | Nombres de las columnas |
| `order.ts` | Lee una orden |
| `row/` | La convierte en transferencia; `problem.ts` dice si no se puede |
| `shared/` | Tipos y redondeo |
