// Planear un gasto o un ingreso.

// ---------- Importaciones ----------
import type { ImportRow } from '../../shared/types'
import { IMPORT_SOURCE, NO_CURRENCY } from './shared/constants'
import { importDetail } from './shared/detail'
import { plannedRow, skippedRow } from './shared/results'
import type { PlanContext, PlannedRow } from '../shared/types'
import { walletByName, walletLabel } from './shared/wallets'

// ---------- Funciones ----------
export function planMovement(row: ImportRow, context: PlanContext): PlannedRow {
  const { wallets, choice, importKeys } = context.input
  const currency = row.currency ?? NO_CURRENCY
  const walletId = walletByName(wallets, row.walletName)?.id ?? choice[currency] ?? ''
  if (!walletId) return skippedRow(row, `Falta elegir la billetera para ${walletLabel(currency)}.`)

  const type = row.kind === 'income' ? 'income' : 'expense'
  const delta = type === 'income' ? row.amount : -row.amount
  context.balances.set(walletId, (context.balances.get(walletId) ?? 0) + delta)

  const params = {
    walletId,
    type,
    amount: row.amount,
    category: row.category,
    description: importDetail(row.detail, context.source),
    occurredAt: row.occurredAt!,
    source: IMPORT_SOURCE,
    importKey: importKeys.get(row.id),
  } as const
  return plannedRow(row, { operation: { type: 'movement', params } })
}
