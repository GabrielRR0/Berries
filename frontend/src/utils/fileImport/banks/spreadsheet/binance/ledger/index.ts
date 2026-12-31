// ENTRADA: "Historial de transacciones" de Binance, una fila por cada cambio de saldo.
// Empieza en parseBinanceLedger: ubica las columnas -> lee las filas -> une las remesas ->
// arma cada fila.

// ---------- Importaciones ----------
import { findUtcOffset, normalizeHeader } from '../../../../shared/cells'
import type { ParsedImport } from '../../../../shared/types'
import { hasColumns, readColumns } from '../../shared/table'
import { LEDGER_COLUMNS, LEDGER_REQUIRED } from './columns'
import { readEntries } from './entries'
import { mergeRemittances } from './remittance'
import { ledgerRow } from './row'

// ---------- Funciones ----------
export function isBinanceLedgerHeader(headers: string[]): boolean {
  return hasColumns(headers, LEDGER_COLUMNS, LEDGER_REQUIRED)
}

// La zona horaria esta arriba de la tabla ("Periodo(UTC--4)"); el export en ingles ya viene en UTC.
function utcOffsetOf(rows: string[][], headerIndex: number): number | null {
  const found = findUtcOffset(rows.slice(0, headerIndex + 1).flat())
  return found ?? (rows[headerIndex]!.map(normalizeHeader).includes('utc time') ? 0 : null)
}

export function parseBinanceLedger(rows: string[][], headerIndex: number, context: { rowId: (line: number) => string }): ParsedImport {
  const table = readColumns(rows, headerIndex, LEDGER_COLUMNS)
  const rowContext = {
    headers: table.headers,
    stored: new Set([table.columns.time, table.columns.coin, table.columns.change]),
    utcOffset: utcOffsetOf(rows, headerIndex),
    rowId: context.rowId,
  }
  return {
    profile: 'binance_ledger',
    title: 'Historial de transacciones de Binance',
    rows: mergeRemittances(readEntries(table)).map((movement) => ledgerRow(movement, rowContext)),
  }
}
