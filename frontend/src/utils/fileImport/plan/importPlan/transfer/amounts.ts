// Cuanto sale y cuanto llega. En una orden P2P del estado de cuenta el lado en USDT es
// `row.amount`; el otro lo escribe el usuario (no se inventa una tasa).

// ---------- Importaciones ----------
import type { Wallet } from '../../../../../services/wallets/interfaces/wallets.interface'
import type { ImportRow } from '../../../shared/types'
import type { AmountInput } from '../../shared/types'

// ---------- Interfaces y tipos ----------
export interface TransferAmounts {
  amount: number
  convertedAmount: number | null
  amountInput: AmountInput | null
  // Nota para el detalle cuando un monto se escribio a mano.
  manualNote: string
  // Falta escribir el monto del otro lado.
  error: string | null
}

// ---------- Funciones ----------
function manualAmounts(row: ImportRow, other: Wallet, typed: number | null): TransferAmounts {
  const sell = row.p2pSide === 'sell'
  const amountInput = { currency: other.currency, verb: sell ? 'llegaron' : 'salieron', value: typed }
  const base = { amount: row.amount, convertedAmount: row.convertedAmount, amountInput, manualNote: '', error: null }
  if (typed === null || !(typed > 0)) {
    return { ...base, error: `Falta cuánto ${amountInput.verb} en ${other.currency}: escríbelo en esta fila (el estado de cuenta no lo trae).` }
  }
  const manualNote = ` · Monto en ${other.currency} escrito al importar`
  if (sell) return { ...base, convertedAmount: typed, manualNote }
  return { ...base, amount: typed, convertedAmount: row.amount, manualNote }
}

export function transferAmounts(row: ImportRow, from: Wallet | undefined, to: Wallet | undefined, typed: number | null): TransferAmounts {
  const plain = { amount: row.amount, convertedAmount: row.convertedAmount, amountInput: null, manualNote: '', error: null }
  if (!row.p2pSide) return plain
  // Si las dos billeteras son de la misma moneda no hace falta escribir nada.
  const other = row.p2pSide === 'sell' ? to : from
  if (other && from && to && from.currency !== to.currency) return manualAmounts(row, other, typed)
  return row.p2pSide === 'buy' ? { ...plain, convertedAmount: row.amount } : plain
}
