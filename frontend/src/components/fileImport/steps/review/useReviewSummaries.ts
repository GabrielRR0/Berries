// Las frases del paso de revision: que billeteras, que se trae y que queda fuera.

// ---------- Importaciones ----------
import { computed } from 'vue'
import type { Wallet } from '../../../../services/wallets/interfaces/wallets.interface'
import type { ImportGroupOption, P2pWallets, WalletChoice } from '../../../../utils/fileImport'

// ---------- Interfaces y tipos ----------
interface ReviewState {
  currencies: () => string[]
  wallets: () => Wallet[]
  choice: () => WalletChoice
  p2pSides: () => { sell: boolean; buy: boolean }
  p2pWallets: () => P2pWallets
  groups: () => ImportGroupOption[]
}

// ---------- Funciones ----------
export function useReviewSummaries(state: ReviewState) {
  // Ids elegidos para todo lo que el archivo necesita ('' = falta).
  const chosen = computed(() => [
    ...state.currencies().map((currency) => state.choice()[currency] ?? ''),
    ...(state.p2pSides().sell ? [state.p2pWallets().sellTo] : []),
    ...(state.p2pSides().buy ? [state.p2pWallets().buyFrom] : []),
  ])

  const walletSummary = computed(() => {
    if (chosen.value.some((id) => !id)) return 'Falta elegir una billetera.'
    const names = chosen.value.map((id) => state.wallets().find((wallet) => wallet.id === id)?.name ?? '')
    return [...new Set(names)].join(', ')
  })

  const groupSummary = computed(() => {
    const off = state.groups().filter((group) => !group.on && !group.locked)
    if (off.length === 0) return 'Todo lo del archivo.'
    return `Sin ${off.map((group) => `${group.label.toLowerCase()} (${group.rows})`).join(', ')}.`
  })

  return { walletSummary, groupSummary }
}
