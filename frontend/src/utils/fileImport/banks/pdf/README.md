# PDF

Entrada: `parseImportPdf` en [index.ts](index.ts).

| Archivo | Qué hace |
|---|---|
| [bdv/](bdv/README.md) | Banco de Venezuela |
| [zinli/](zinli/README.md) | Zinli |
| `shared/layout.ts` | Arma líneas y columnas según la posición del texto |
| `shared/rows.ts` | Arma la fila para importar |

## Agregar un banco

1. Crear `pdf/<banco>/` con `index.ts` y `README.md`.
2. Agregar una línea en `PROFILES` de [index.ts](index.ts).
3. Probarlo en `<banco>/specs/` con datos inventados.
