# useFileImport

Entrada: `useFileImport` en [index.ts](index.ts). Recorrido: `loadFile` → revisar → `runImport`.

| Archivo | Qué hace |
|---|---|
| `duplicates.ts` | Huellas de las filas y cuáles ya están registradas |
| `settings.ts` | Billeteras, "Qué importar" y montos escritos a mano |
| `send.ts` | Registra en el servidor lo que dice el plan |
| `shared/requests.ts` | Espera ante el límite por minuto y permite cortar |
| `shared/types.ts` | Tipos |
