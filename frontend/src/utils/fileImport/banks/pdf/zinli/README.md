# Zinli (PDF)

Entrada: `parseZinliStatement` en [index.ts](index.ts). Se lee en este orden:

| Archivo | Qué hace |
|---|---|
| `detect.ts` | ¿Es un PDF de Zinli? |
| `movements.ts` | Lee las filas por posición |
| `rows.ts` | Arma cada movimiento |
| `checks.ts` | Saldo inicial + movimientos = saldo final |
| `shared/` | Títulos de la tabla y tipos |
| `specs/` | Pruebas |
