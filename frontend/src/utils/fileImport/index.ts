// ENTRADA DE LA IMPORTACION DE ARCHIVOS. Desde fuera se importa solo desde aqui.
//
// El recorrido, de principio a fin:
//   1. openImportFile   comprueba el archivo y lo lee aislado        (reading/, sandbox/)
//   2.                  reconoce el banco y lo interpreta            (banks/)
//   3. planImport       decide que se registra, donde y que se salta (plan/)
// Registrar en el servidor lo hace composables/fileImport.

// ---------- Importaciones ----------
import { parseImportPdf, parseImportTable } from './banks'
import { ImportFileError, readImportDocument } from './reading'
import type { ParsedImport } from './shared'

// ---------- Funciones ----------
// Pasos 1 y 2: del archivo elegido a sus movimientos.
export async function openImportFile(file: File): Promise<ParsedImport> {
  const content = await readImportDocument(file)
  const parsed = content.kind === 'pdf' ? parseImportPdf(content.items) : parseImportTable(content.rows)
  if (parsed.rows.length === 0) throw new ImportFileError('El archivo no trae filas con datos debajo de los encabezados.')
  return parsed
}

// ---------- Lo que se usa desde fuera ----------
export * from './banks'
export * from './plan'
export * from './reading'
export * from './shared'
