// Planear una transferencia entre billeteras.

// ---------- Importaciones ----------
import type { Wallet } from '../../../../../services/wallets/interfaces/wallets.interface'
import { formatCurrency } from '../../../../formatters/formatCurrency'
import type { ImportRow } from '../../../shared/types'
import { importDetail } from '../shared/detail'
import { plannedRow, skippedRow } from '../shared/results'
import { transferAmounts } from './amounts'
import type { TransferAmounts } from './amounts'
import { transferWallets } from './wallets'
import type { PlanContext, PlannedRow } from '../../shared/types'

// ---------- Funciones ----------
// Actualiza los saldos proyectados; si no alcanza, avisa y no los toca.
function projectBalances(row: ImportRow, context: PlanContext, ids: { fromId: string; toId: string }, amounts: TransferAmounts): string | null {
  const { balances, walletById } = context
  const needed = amounts.amount + row.fee
  const available = balances.get(ids.fromId) ?? 0
  const from = walletById.get(ids.fromId)
  if (available + 1e-9 < needed && from) {
    return `Saldo insuficiente: a esta altura ${from.name} tendría ${formatCurrency(available, from.currency)} y se necesitan ${formatCurrency(needed, from.currency)}.`
  }
  balances.set(ids.fromId, available - needed)
  balances.set(ids.toId, (balances.get(ids.toId) ?? 0) + (amounts.convertedAmount ?? amounts.amount))
  return null
}

function flowOf(row: ImportRow, from: Wallet | undefined, to: Wallet | undefined, amounts: TransferAmounts) {
  if (!from || !to) return null
  const received = amounts.convertedAmount ?? amounts.amount
  return { from: from.currency, to: to.currency, sent: amounts.amount, received, fee: row.fee }
}

function transferParams(row: ImportRow, context: PlanContext, ids: { fromId: string; toId: string }, amounts: TransferAmounts) {
  return {
    fromWalletId: ids.fromId,
    toWalletId: ids.toId,
    amount: amounts.amount,
    fee: row.fee > 0 ? row.fee : undefined,
    convertedAmount: amounts.convertedAmount ?? undefined,
    occurredAt: row.occurredAt!,
    importKey: context.input.importKeys.get(row.id),
    note: importDetail(`${row.detail}${amounts.manualNote}`, context.source),
  }
}

export function planTransfer(row: ImportRow, context: PlanContext): PlannedRow {
  const ids = transferWallets(row, context)
  if ('error' in ids) return skippedRow(row, ids.error)

  const from = context.walletById.get(ids.fromId)
  const to = context.walletById.get(ids.toId)
  const amounts = transferAmounts(row, from, to, context.input.manualAmounts?.get(row.id) ?? null)
  if (amounts.error) return skippedRow(row, amounts.error, false, amounts.amountInput)

  return plannedRow(row, {
    warning: projectBalances(row, context, ids, amounts),
    amountInput: amounts.amountInput,
    flow: flowOf(row, from, to, amounts),
    operation: { type: 'transfer', params: transferParams(row, context, ids, amounts) },
  })
}
