// Sacar de una fila la fecha, el tipo y el monto.

// ---------- Importaciones ----------
import { parseDateCell, parseLooseNumber } from '../../../../shared/cells'
import type { CellDate } from '../../../../shared/cells'
import type { ImportKind } from '../../../../shared/types'
import { normalizeForMatch } from '../../../../../screenshotScan/textLines'
import type { TableRecord } from '../../shared/table'
import type { GenericColumn } from '../shared/types'

// ---------- Constantes ----------
const TYPE_WORDS: [ImportKind, RegExp][] = [
  ['transfer', /^(transferencia|transfer)/],
  ['income', /^(ingreso|income|abono|credito|deposito|entrada|cobro|recibido)/],
  ['expense', /^(gasto|egreso|expense|cargo|debito|retiro|salida|pago|compra)/],
]

// ---------- Funciones ----------
// La hora puede venir en la fecha o en su propia columna.
export function readDate(record: TableRecord<GenericColumn>): CellDate | null {
  const date = parseDateCell(record.cell('date'))
  if (!date || date.time) return date
  const time = record.cell('time').match(/^(\d{1,2}):(\d{2})/)
  if (time && Number(time[1]) < 24 && Number(time[2]) < 60) date.time = `${time[1]!.padStart(2, '0')}:${time[2]}`
  return date
}

// El tipo sale de la columna "tipo", de las columnas cargo/abono o del signo del monto.
export function readAmount(record: TableRecord<GenericColumn>): { kind: ImportKind | null; amount: number | null } {
  const word = normalizeForMatch(record.cell('type'))
  const written = TYPE_WORDS.find(([, pattern]) => pattern.test(word))?.[0] ?? null
  const signed = parseLooseNumber(record.cell('amount'))
  if (signed) return { kind: written ?? (signed < 0 ? 'expense' : 'income'), amount: Math.abs(signed) }
  const debit = parseLooseNumber(record.cell('debit'))
  if (debit) return { kind: written ?? 'expense', amount: Math.abs(debit) }
  const credit = parseLooseNumber(record.cell('credit'))
  if (credit) return { kind: written ?? 'income', amount: Math.abs(credit) }
  return { kind: written, amount: null }
}
