// De una fila del estado de cuenta a una fila para importar.

// ---------- Importaciones ----------
import { cellDateToIso, describeColumns, parseDateCell } from '../../../../../shared/cells'
import type { ImportRow } from '../../../../../shared/types'
import { classifyOperation } from './operations'
import { P2P_TRADING } from '../shared/patterns'
import { classifyRemittance } from './remittance'
import type { LedgerMovement } from '../shared/types'
import type { LedgerEntry } from '../shared/types'

// ---------- Interfaces y tipos ----------
export interface RowContext {
  headers: string[]
  // Columnas que ya tienen campo propio y no se repiten en el detalle.
  stored: ReadonlySet<number>
  utcOffset: number | null
  rowId: (line: number) => string
}

// ---------- Funciones ----------
function detailOf({ entry, parts }: LedgerMovement, context: RowContext): string {
  const describe = (item: LedgerEntry) => describeColumns(context.headers, item.record.cells, context.stored).join(' · ')
  if (!parts) return describe(entry)
  return parts.map((part) => `Fila ${part.record.line}: ${part.change} ${part.coin ?? ''} · ${describe(part)}`).join(' · ')
}

function missingData(change: number | null, coin: string | null, hasDate: boolean): string | null {
  if (change === null || change === 0) return 'La fila no trae un cambio de saldo válido.'
  if (!coin) return 'No se reconoce la moneda de la fila.'
  return hasDate ? null : 'La fila no trae una fecha válida.'
}

// Orden P2P: es una transferencia entre Binance y tu banco o Zinli, pero aqui solo se ve el
// lado en USDT; el otro lo completa la configuracion P2P.
function p2pFields(entry: LedgerEntry, income: boolean) {
  const isOrder = P2P_TRADING.test(entry.kind)
  const side = isOrder ? (income ? 'buy' : 'sell') : null
  return {
    p2pSide: side,
    kind: side ? 'transfer' : income ? 'income' : 'expense',
    fromCurrency: side === 'sell' ? entry.coin : null,
    toCurrency: side === 'buy' ? entry.coin : null,
    reference: isOrder && /^\d{10,}$/.test(entry.remark) ? entry.remark : null,
  } as const
}

export function ledgerRow(movement: LedgerMovement, context: RowContext): ImportRow {
  const { entry, change, parts } = movement
  const date = parseDateCell(entry.stamp)
  const classified = parts ? classifyRemittance(change) : classifyOperation(entry)
  return {
    id: context.rowId(entry.record.line),
    line: entry.record.line,
    ...p2pFields(entry, (change ?? 0) > 0),
    label: classified.label,
    occurredAt: date ? cellDateToIso(date, context.utcOffset) : null,
    occurredOn: date?.date ?? null,
    time: date?.time ?? null,
    stamp: date ? entry.stamp : null,
    amount: Math.abs(change ?? 0),
    fee: 0,
    convertedAmount: null,
    currency: entry.coin,
    category: classified.category,
    walletName: null,
    detail: detailOf(movement, context),
    skipReason: classified.skipReason ?? missingData(change, entry.coin, date !== null),
    notice: classified.notice,
    group: classified.group,
  }
}
