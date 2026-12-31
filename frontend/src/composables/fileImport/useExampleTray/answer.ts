// Lo que haria el servidor con una respuesta, en version corta para el ejemplo.

// ---------- Importaciones ----------
import type { AnswerParams, TrayItem } from '../../../services/imports/interfaces/imports.interface'
import { currencyName } from '../../../utils/fileImport'
import { EXAMPLE_WALLETS } from './data'

// ---------- Funciones ----------
const currencyOf = (id: string | null) => EXAMPLE_WALLETS.find((wallet) => wallet.id === id)?.currency ?? ''

// Viene de (o va a) otra cuenta: si es otra moneda, falta saber cuanto fue en ella.
function asTransfer(item: TrayItem, other: string): TrayItem {
  const incoming = item.originalKind === 'income'
  const same = currencyOf(other) === currencyOf(item.walletId)
  const otherAmount = same ? item.amount : null
  return {
    ...item,
    kind: 'transfer',
    walletId: incoming ? other : item.walletId,
    counterWalletId: incoming ? item.walletId : other,
    amount: incoming ? otherAmount : item.amount,
    counterAmount: incoming ? item.amount : otherAmount,
    status: same ? 'ready' : 'needs_info',
    reason: same ? null : `Falta cuánto fue en ${currencyName(currencyOf(other))}.`,
  }
}

export function answered(item: TrayItem, { action, walletId, amount }: AnswerParams): TrayItem {
  if (action === 'ignore') return { ...item, status: 'discarded' }
  if (action === 'transfer' && walletId) return asTransfer(item, walletId)
  if (action === 'complete' && amount) {
    return { ...item, amount: item.amount ?? amount, counterAmount: item.counterAmount ?? amount, status: 'ready', reason: null }
  }
  return { ...item, status: 'ready' }
}
