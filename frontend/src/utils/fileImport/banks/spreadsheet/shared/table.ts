// Leer una planilla por el nombre de sus columnas, sin importar el orden en que vengan.

// ---------- Importaciones ----------
import { findColumn, normalizeHeader } from '../../../shared/cells'

// ---------- Interfaces y tipos ----------
// Nombres con los que puede venir cada columna.
export type ColumnAliases<K extends string> = Record<K, readonly string[]>

export interface TableRecord<K extends string> {
  // Numero de fila tal como se ve en Excel.
  line: number
  cells: string[]
  // Texto de una columna; '' si el archivo no la trae.
  cell: (key: K) => string
}

export interface Table<K extends string> {
  headers: string[]
  // Posicion de cada columna; -1 si no esta.
  columns: Record<K, number>
  records: TableRecord<K>[]
}

// ---------- Funciones ----------
export function hasColumns<K extends string>(headers: string[], aliases: ColumnAliases<K>, required: K[]): boolean {
  return required.every((key) => findColumn(headers, aliases[key]) !== -1)
}

function locateColumns<K extends string>(headers: string[], aliases: ColumnAliases<K>): Record<K, number> {
  const normalized = headers.map(normalizeHeader)
  const keys = Object.keys(aliases) as K[]
  return Object.fromEntries(keys.map((key) => [key, findColumn(normalized, aliases[key])])) as Record<K, number>
}

const isBlank = (cells: string[]) => cells.every((value) => value.trim() === '')

export function readColumns<K extends string>(rows: string[][], headerIndex: number, aliases: ColumnAliases<K>): Table<K> {
  const headers = rows[headerIndex]!
  const columns = locateColumns(headers, aliases)
  const records = rows.slice(headerIndex + 1).flatMap((cells, offset) => {
    if (isBlank(cells)) return []
    const cell = (key: K) => (columns[key] === -1 ? '' : (cells[columns[key]] ?? '').trim())
    return [{ line: headerIndex + offset + 2, cells, cell }]
  })
  return { headers, columns, records }
}
