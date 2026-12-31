# Importar archivos

Entrada: [index.ts](index.ts). Desde fuera se importa solo desde ahí.

## Recorrido

1. `openImportFile(file)` comprueba el archivo y lo lee aislado (`reading/`).
2. El mismo paso reconoce el banco y lo interpreta (`banks/`).
3. `buildTrayRows(...)` arma las filas de la bandeja (`tray/`, sobre el plan de `plan/`).
4. `composables/fileImport/useFileImport/` las envía. El cruce y el registro son del servidor
   (`backend/app/modules/imports`).

## Árbol

```
index.ts                 entrada del módulo
shared/                  tipos y utilidades que usan varias carpetas
reading/                 comprobar el archivo y leerlo aislado
  sandbox/               el iframe
banks/                   interpretar lo leído
  pdf/                   bdv/, zinli/
  spreadsheet/           binance/, generic/
plan/                    qué movimiento sale de cada fila
  importPlan/
tray/                    filas para la bandeja del servidor
```

## Reglas de las carpetas

- El `index.ts` es la entrada de su carpeta y lo único que usa quien está fuera.
- Un archivo que usa uno solo vive dentro de la carpeta de quien lo usa.
- Un archivo que usan varios hermanos vive en `shared/`, junto al `index.ts` que los agrupa.
- Cada archivo tiene sus secciones en este orden: Importaciones, Interfaces y tipos, Constantes, Funciones.
- Las pruebas van en `specs/`.
