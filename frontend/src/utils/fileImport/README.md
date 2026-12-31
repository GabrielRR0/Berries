# Importar archivos

Entrada: [index.ts](index.ts). Desde fuera se importa solo desde ahí.

## Recorrido

1. `openImportFile(file)` comprueba el archivo y lo lee aislado (`reading/`).
2. El mismo paso reconoce el banco y lo interpreta (`banks/`).
3. `planImport(...)` decide qué se registra, con qué billetera y qué se salta (`plan/`).
4. `composables/fileImport/useFileImport/` pide la confirmación y registra en el servidor.

## Árbol

```
index.ts                 entrada del módulo
shared/                  tipos y utilidades que usan varias carpetas
reading/                 comprobar el archivo y leerlo aislado
  sandbox/               el iframe
banks/                   interpretar lo leído
  pdf/                   bdv/, zinli/
  spreadsheet/           binance/, generic/
plan/                    qué se registra
  importPlan/
```

## Reglas de las carpetas

- El `index.ts` es la entrada de su carpeta y lo único que usa quien está fuera.
- Un archivo que usa uno solo vive dentro de la carpeta de quien lo usa.
- Un archivo que usan varios hermanos vive en `shared/`, junto al `index.ts` que los agrupa.
- Cada archivo tiene sus secciones en este orden: Importaciones, Interfaces y tipos, Constantes, Funciones.
- Las pruebas van en `specs/`.
