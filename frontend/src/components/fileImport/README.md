# Pantalla de importar

Entrada: [FileImportView.vue](FileImportView.vue) (ruta `/movimientos/importar`). Un paso a la vez:

| Paso | Carpeta | Qué pregunta |
|---|---|---|
| 1 | `steps/bank/` | De qué banco son los movimientos |
| 2 | `steps/wallet/` | En qué billetera se guardan |
| 3 | `steps/upload/` | El archivo |
| 4 | `steps/review/` | Qué se va a guardar; lo demás se abre solo si hace falta |
| — | `steps/result/` | Cómo terminó |

Al salir con un archivo cargado, `leave/` pregunta si guardar un borrador.

`shared/stepLayout.css` tiene lo común de los pasos. `FileImportEntryButton.vue` es el botón en Movimientos.
La lógica está en `composables/fileImport/`.
