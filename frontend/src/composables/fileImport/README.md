# Composables de importar archivos

| Archivo | Qué hace |
|---|---|
| [useFileImport/](useFileImport/README.md) | Todo el recorrido: leer, revisar y registrar |
| `useImportFlow/` | En qué paso estás y qué se sabe de cada banco |
| `useImportDraft/` | Ofrecer, guardar y borrar el borrador |
| `useImportPreview.ts` | Filtro y paginado de la vista previa |
| `useImportLeaveGuard.ts` | Aviso al salir con una importación en curso |

La lógica que no depende de la pantalla está en `utils/fileImport/`.
