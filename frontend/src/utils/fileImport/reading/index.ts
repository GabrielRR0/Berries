// ENTRADA de la lectura de archivos.
// Empieza en readImportDocument: fileChecks revisa el archivo -> se lee aislado (sandbox/).
// formats/ (CSV, XLSX, ZIP) corre dentro del lector aislado.

// ---------- Importaciones ----------
import { readIsolated } from './sandbox'
import type { Extracted } from './sandbox'
import { inspectFile } from './inspectFile'
import { ImportFileError } from './shared/errors'

// ---------- Funciones ----------
export async function readImportDocument(file: File): Promise<Extracted> {
  return readIsolated(await inspectFile(file))
}

// Solo planillas (.xlsx o .csv).
export async function readTableFile(file: File): Promise<string[][]> {
  const document = await readImportDocument(file)
  if (document.kind !== 'table') throw new ImportFileError('Ese archivo no es una planilla.')
  return document.rows
}

// ---------- Lo que se usa desde fuera ----------
export { IMPORT_FILE_ACCEPT } from './inspectFile'
export { ImportFileError } from './shared/errors'
