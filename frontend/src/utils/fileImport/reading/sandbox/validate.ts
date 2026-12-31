// Tercera barrera: la respuesta del lector aislado se trata como hostil. Solo pasan textos
// simples y numeros, con exactamente los campos esperados y los mismos topes.
import { cleanText } from '../../shared/cleanText'
import { ImportFileError } from '../shared/errors'
import { checkColumnCount, checkRowCount } from '../../shared/limits'
import { MAX_PDF_ITEMS, MAX_PDF_PAGES } from './shared/protocol'
import type { Extracted } from './shared/protocol'
import type { PdfItem } from '../../shared/types'

const invalid = () => new ImportFileError('No se pudo leer el archivo.')

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw invalid()
  return value as Record<string, unknown>
}

function finite(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw invalid()
  return value
}

function text(value: unknown): string {
  if (typeof value !== 'string') throw invalid()
  return cleanText(value)
}

function pdfItem(value: unknown): PdfItem {
  const item = record(value)
  const page = finite(item.page)
  if (!Number.isInteger(page) || page < 1 || page > MAX_PDF_PAGES) throw invalid()
  return { page, x: finite(item.x), y: finite(item.y), width: finite(item.width), text: text(item.text) }
}

export function validateReply(reply: unknown): Extracted {
  const body = record(reply)
  if (body.ok !== true) {
    throw new ImportFileError(typeof body.message === 'string' ? cleanText(body.message, 200) : 'No se pudo leer el archivo.')
  }
  const data = record(body.data)
  if (data.kind === 'table' && Array.isArray(data.rows)) {
    checkRowCount(data.rows.length)
    const rows = data.rows.map((row: unknown) => {
      if (!Array.isArray(row)) throw invalid()
      checkColumnCount(row.length)
      // Array.from rellena los huecos de una fila dispersa.
      return Array.from(row, (cell) => (cell === undefined ? '' : text(cell)))
    })
    return { kind: 'table', rows }
  }
  if (data.kind === 'pdf' && Array.isArray(data.items) && data.items.length <= MAX_PDF_ITEMS) {
    return { kind: 'pdf', items: data.items.map(pdfItem) }
  }
  throw invalid()
}
