// Primera barrera, antes de abrir nada: tamano, extension permitida y que los primeros bytes
// correspondan a esa extension. Si no coinciden se rechaza; no se intenta leer de otra forma.

const MAX_IMPORT_FILE_BYTES = 5 * 1024 * 1024

// ---------- Importaciones ----------
import { ImportFileError } from './shared/errors'
import type { ImportFileKind } from './shared/errors'

// ---------- Constantes ----------
export const IMPORT_FILE_ACCEPT =
  '.pdf,.xlsx,.csv,application/pdf,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

// ---------- Funciones ----------
const startsWith = (bytes: Uint8Array, signature: number[]) => signature.every((byte, index) => bytes[index] === byte)
const PDF = [0x25, 0x50, 0x44, 0x46, 0x2d] // %PDF-
const ZIP = [0x50, 0x4b, 0x03, 0x04]

function looksLikeText(bytes: Uint8Array): boolean {
  if (bytes.includes(0) || startsWith(bytes, PDF) || startsWith(bytes, ZIP)) return false
  // HTML o XML disfrazado de CSV.
  const head = new TextDecoder().decode(bytes.subarray(0, 512)).replace(/^\uFEFF/, '').trimStart()
  return !head.startsWith('<')
}

export async function inspectFile(file: File): Promise<{ kind: ImportFileKind; bytes: Uint8Array }> {
  if (file.size === 0) throw new ImportFileError('El archivo está vacío.')
  if (file.size > MAX_IMPORT_FILE_BYTES) throw new ImportFileError('El archivo pesa más de 5 MB. Divídelo en partes más pequeñas.')
  const name = file.name.toLowerCase()
  if (name.endsWith('.xls')) {
    throw new ImportFileError('Los .xls antiguos no se pueden leer. Ábrelo en Excel y guárdalo como .xlsx o .csv.')
  }
  const kind: ImportFileKind | null = name.endsWith('.pdf') ? 'pdf' : name.endsWith('.xlsx') ? 'xlsx' : name.endsWith('.csv') ? 'csv' : null
  if (!kind) throw new ImportFileError('Solo se aceptan archivos .pdf, .xlsx o .csv.')

  const bytes = new Uint8Array(await file.arrayBuffer())
  const matches = kind === 'pdf' ? startsWith(bytes, PDF) : kind === 'xlsx' ? startsWith(bytes, ZIP) : looksLikeText(bytes)
  if (!matches) throw new ImportFileError(`El contenido no corresponde a un archivo .${kind}. Por seguridad no se abre.`)
  return { kind, bytes }
}
