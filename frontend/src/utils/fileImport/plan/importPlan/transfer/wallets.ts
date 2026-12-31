// De que billetera sale una transferencia y a cual llega.

// ---------- Importaciones ----------
import type { ImportRow } from '../../../shared/types'
import { walletLabel } from '../shared/wallets'
import type { PlanContext } from '../../shared/types'

// ---------- Interfaces y tipos ----------
type TransferWallets = { fromId: string; toId: string } | { error: string }

// ---------- Funciones ----------
function sourceId(row: ImportRow, context: PlanContext): string {
  if (row.p2pSide === 'buy') return context.input.p2pWallets?.buyFrom ?? ''
  return row.fromCurrency ? (context.input.choice[row.fromCurrency] ?? '') : ''
}

function targetId(row: ImportRow, context: PlanContext): string {
  if (row.p2pSide === 'sell') return context.input.p2pWallets?.sellTo ?? ''
  return row.toCurrency ? (context.input.choice[row.toCurrency] ?? '') : ''
}

export function transferWallets(row: ImportRow, context: PlanContext): TransferWallets {
  const fromId = sourceId(row, context)
  const toId = targetId(row, context)
  if (!fromId) {
    return {
      error:
        row.p2pSide === 'buy'
          ? 'Falta elegir de qué billetera sale el dinero de las compras P2P.'
          : `Falta elegir la billetera en ${walletLabel(row.fromCurrency ?? '?')}.`,
    }
  }
  if (!toId) {
    return {
      error:
        row.p2pSide === 'sell'
          ? 'Falta elegir a qué billetera llega el dinero de las ventas P2P.'
          : `Falta elegir la billetera en ${walletLabel(row.toCurrency ?? '?')}.`,
    }
  }
  if (fromId === toId) return { error: 'Origen y destino son la misma billetera.' }
  return { fromId, toId }
}
