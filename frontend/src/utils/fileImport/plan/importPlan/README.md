# El plan de importación

Entrada: `planImport` en [index.ts](index.ts). Se lee en este orden:

| Archivo | Qué hace |
|---|---|
| `skips.ts` | Lo que no se importa: repetido, ya registrado, desactivado |
| `movement.ts` | Planea un gasto o ingreso |
| `transfer/` | Planea una transferencia; `wallets.ts` de dónde a dónde, `amounts.ts` cuánto |
| `shared/` | Huella, texto que se guarda, billeteras, resultados y constantes |
