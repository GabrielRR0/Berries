// De las filas de la planilla a filas del estado de cuenta.

// ---------- Importaciones ----------
import { berryCurrency, normalizeHeader, parsePlainNumber } from '../../../../shared/cells'
import type { Table } from '../../shared/table'
import type { LedgerColumn, LedgerEntry } from './shared/types'

// ---------- Funciones ----------
export function readEntries(table: Table<LedgerColumn>): LedgerEntry[] {
  return table.records.map((record) => ({
    record,
    operation: record.cell('operation'),
    kind: normalizeHeader(record.cell('operation')),
    coin: berryCurrency(record.cell('coin')),
    change: parsePlainNumber(record.cell('change')),
    stamp: record.cell('time'),
    remark: record.cell('remark'),
  }))
}
