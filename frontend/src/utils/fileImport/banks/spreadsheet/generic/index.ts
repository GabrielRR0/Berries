// ENTRADA: cualquier planilla de gastos e ingresos (la plantilla de Berry, un estado de cuenta
// exportado, una hoja propia). Se reconocen las columnas por su encabezado.
// Empieza en parseGenericMovements: ubica las columnas -> arma cada fila.

// ---------- Importaciones ----------
import { findColumn } from '../../../shared/cells'
import type { ParsedImport } from '../../../shared'
import { readColumns } from '../shared/table'
import { GENERIC_COLUMNS, STORED_COLUMNS } from './columns'
import { movementRow } from './rows'
import type { GenericColumn } from './shared/types'

// ---------- Funciones ----------
export function isGenericHeader(headers: string[]): boolean {
  const has = (key: GenericColumn) => findColumn(headers, GENERIC_COLUMNS[key]) !== -1
  return has('date') && (has('amount') || has('debit') || has('credit'))
}

export function parseGenericMovements(rows: string[][], headerIndex: number, context: { rowId: (line: number) => string }): ParsedImport {
  const table = readColumns(rows, headerIndex, GENERIC_COLUMNS)
  const stored = new Set(STORED_COLUMNS.map((key) => table.columns[key]).filter((column) => column !== -1))
  const rowContext = { headers: table.headers, stored, rowId: context.rowId }
  return { profile: 'generic', title: 'Planilla de movimientos', rows: table.records.map((record) => movementRow(record, rowContext)) }
}

// ---------- Lo que se usa desde fuera ----------
export { downloadImportTemplate } from './downloadTemplate'
