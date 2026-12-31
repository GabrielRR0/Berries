# Pantalla de importar

Entrada: [FileImportView.vue](FileImportView.vue) (ruta `/movimientos/importar`). Un paso a la vez:

| Paso | Carpeta | Qué pregunta |
|---|---|---|
| 1 | `steps/bank/` | De qué banco son los movimientos |
| 2 | `steps/wallet/` | En qué billetera se guardan |
| 3 | `steps/upload/` | El archivo |
| 4 | `steps/tray/` | La bandeja: una pregunta a la vez, guardar y deshacer |

Lo subido queda guardado en el servidor, así que se puede salir y seguir otro día: el paso 1
muestra cuántos faltan por revisar.

Hojas que se abren desde los pasos: `balance/` («Cuadra tu saldo», al terminar de guardar),
`settings/` (cómo importo y respuestas recordadas) y
`bankRequest/` («Pide tu banco», también cuando no se reconoce un archivo).

`shared/stepLayout.css` tiene lo común de los pasos. `FileImportEntryButton.vue` es el botón en Movimientos.
La lógica está en `composables/fileImport/`.
