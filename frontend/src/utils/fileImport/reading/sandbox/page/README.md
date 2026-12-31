# Página del iframe

No tiene `index.ts`: son dos entradas independientes que empaqueta `scripts/build-sandbox.mjs`.

| Archivo | Qué hace |
|---|---|
| `host/` | Recibe el archivo y contesta. `table/` lee XLSX y CSV |
| `worker/` | Lee el PDF sin bloquear. `pdf.ts` saca el texto |
