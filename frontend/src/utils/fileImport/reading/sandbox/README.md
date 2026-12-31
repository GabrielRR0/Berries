# Lector aislado

Entrada: `readIsolated` en [index.ts](index.ts). El archivo se abre en un iframe sin acceso a la sesión ni a la red.

| Archivo | Qué hace |
|---|---|
| `client.ts` | Fuera: crea el iframe y espera la respuesta |
| [page/](page/README.md) | Dentro: la página del iframe |
| `validate.ts` | Fuera: revisa la respuesta como si fuera hostil |
| `shared/protocol.ts` | Lo que viaja entre los dos lados, y los topes |
| `specs/` | Pruebas |

La página se genera con `npm run sandbox` (`scripts/build-sandbox.mjs`). Nunca agregar `allow-same-origin` al iframe.
