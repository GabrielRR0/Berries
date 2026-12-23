import { parseCsv } from './csv'
import { readXlsxRows } from './xlsx'
import { checkColumnCount, checkRowCount } from './limits'

export const IMPORT_FILE_ACCEPT = '.xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
export const MAX_IMPORT_FILE_BYTES = 5 * 1024 * 1024
export { MAX_IMPORT_ROWS } from './limits'

export class ImportFileError extends Error {}

function looksLikeZip(bytes: Uint8Array): boolean {
  return bytes[0] === 0x50 && bytes[1] === 0x4b
}

// Texto de un CSV: UTF-8, y si no lo es (Excel en Windows guarda en Latin-1) se relee asi.
function decodeText(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('windows-1252').decode(bytes)
  }
}

// Filas (texto por celda) de un .xlsx o .csv. Se decide por el contenido, no solo por el
// nombre: un .xlsx renombrado a .csv tambien se lee.
export async function readTableFile(file: File): Promise<string[][]> {
  if (file.size === 0) throw new ImportFileError('El archivo está vacío.')
  if (file.size > MAX_IMPORT_FILE_BYTES) throw new ImportFileError('El archivo pesa más de 5 MB. Divídelo en partes más pequeñas.')
  const name = file.name.toLowerCase()
  if (name.endsWith('.xls')) {
    throw new ImportFileError('Los .xls antiguos no se pueden leer. Ábrelo en Excel y guárdalo como .xlsx o .csv.')
  }

  const bytes = new Uint8Array(await file.arrayBuffer())
  let rows: string[][]
  if (looksLikeZip(bytes)) rows = await readXlsxRows(bytes)
  else if (name.endsWith('.xlsx')) throw new ImportFileError('El archivo .xlsx está dañado.')
  else rows = parseCsv(decodeText(bytes))

  checkRowCount(rows.length)
  for (const row of rows) checkColumnCount(row.length)
  return rows
}
