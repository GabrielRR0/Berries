// El texto que se guarda con cada movimiento (el nombre del archivo no se guarda nunca).

// ---------- Importaciones ----------
import type { ParsedImport } from '../../../shared/types'
import { MAX_DETAIL_LENGTH } from './constants'

// ---------- Funciones ----------
// "2026-11" -> "noviembre de 2026"
function monthName(value: string): string {
  const date = new Date(Number(value.slice(0, 4)), Number(value.slice(5, 7)) - 1, 1)
  return date.toLocaleDateString('es', { month: 'long', year: 'numeric' })
}

// De donde vino: el banco y los meses que abarca.
export function importSource(parsed: ParsedImport): string {
  const months = parsed.rows.flatMap((row) => (row.occurredOn ? [row.occurredOn.slice(0, 7)] : [])).sort()
  if (months.length === 0) return parsed.title
  const first = months[0]!
  const last = months[months.length - 1]!
  return `${parsed.title}, ${first === last ? monthName(first) : `${monthName(first)} a ${monthName(last)}`}`
}

// Las columnas sin campo propio y, al final, que vino de una importacion.
export function importDetail(detail: string, source: string): string {
  const suffix = `Importado de ${source}`.slice(0, 200)
  const room = MAX_DETAIL_LENGTH - suffix.length - 3
  const body = detail.length > room ? `${detail.slice(0, room - 1)}…` : detail
  return body ? `${body} · ${suffix}` : suffix
}
