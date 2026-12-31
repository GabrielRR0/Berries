// De una fila de la planilla a una fila para importar.

// ---------- Importaciones ----------
import { berryCurrency, cellDateToIso, describeColumns } from '../../../../shared/cells'
import type { ImportRow } from '../../../../shared/types'
import type { TableRecord } from '../../shared/table'
import { DEFAULT_CATEGORY } from '../../../shared/categories'
import type { GenericColumn } from '../shared/types'
import { readAmount, readDate } from './values'

// ---------- Interfaces y tipos ----------
export interface RowContext {
  headers: string[]
  stored: ReadonlySet<number>
  rowId: (line: number) => string
}

// ---------- Funciones ----------
function problem(amount: number | null, hasDate: boolean, transfer: boolean): string | null {
  if (amount === null) return 'La fila no trae un monto válido.'
  if (!hasDate) return 'La fila no trae una fecha válida.'
  return transfer ? 'Las transferencias de una planilla propia aún no se importan: regístrala desde Movimientos.' : null
}

export function movementRow(record: TableRecord<GenericColumn>, context: RowContext): ImportRow {
  const date = readDate(record)
  const { kind, amount } = readAmount(record)
  const movement = kind === 'income' ? 'income' : 'expense'
  const description = record.cell('description')
  const extra = describeColumns(context.headers, record.cells, context.stored)
  return {
    id: context.rowId(record.line),
    line: record.line,
    kind: kind ?? 'expense',
    label: description || (movement === 'income' ? 'Ingreso' : 'Gasto'),
    occurredAt: date ? cellDateToIso(date, null) : null,
    occurredOn: date?.date ?? null,
    time: date?.time ?? null,
    stamp: null,
    amount: amount ?? 0,
    fee: 0,
    convertedAmount: null,
    fromCurrency: null,
    toCurrency: null,
    currency: berryCurrency(record.cell('currency')),
    category: record.cell('category') || DEFAULT_CATEGORY[movement],
    walletName: record.cell('wallet') || null,
    reference: record.cell('reference') || null,
    detail: [description, ...extra].filter(Boolean).join(' · '),
    skipReason: problem(amount, date !== null, kind === 'transfer'),
    notice: null,
    p2pSide: null,
    group: movement,
  }
}
