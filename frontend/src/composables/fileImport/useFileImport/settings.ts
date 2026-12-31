// En que billetera se guarda cada cosa. Lo elegido en importaciones anteriores es el punto de
// partida.

// ---------- Importaciones ----------
import { computed, ref, watch } from 'vue'
import { useWalletsStore } from '../../../stores/wallets.store'
import {
  currenciesInUse,
  defaultP2pWallets,
  defaultWalletChoice,
  loadImportWalletPreference,
  saveImportWalletPreference,
} from '../../../utils/fileImport'
import type { P2pWallets, ParsedImport, WalletChoice } from '../../../utils/fileImport'

// ---------- Funciones ----------
// Solo las elecciones ya hechas (no vacias), para no tapar lo guardado con un ''.
function pickSet<T extends object>(value: T): Partial<T> {
  return Object.fromEntries(Object.entries(value).filter(([, id]) => id)) as Partial<T>
}

export function useImportSettings() {
  const walletsStore = useWalletsStore()
  const preference = loadImportWalletPreference()
  const choice = ref<WalletChoice>({})
  const p2pWallets = ref<P2pWallets>({ sellTo: '', buyFrom: '' })
  const wallets = computed(() => walletsStore.wallets)

  const remembered = () => ({ ...preference.byCurrency, ...(pickSet(choice.value) as WalletChoice) })
  const suggestP2p = () => defaultP2pWallets(wallets.value, { ...preference.p2p, ...pickSet(p2pWallets.value) })

  watch(wallets, () => (p2pWallets.value = suggestP2p()), { immediate: true })

  // La billetera que se usaria para una moneda, aunque todavia no haya archivo.
  function suggestedWallet(currency: string, hints: string[] = []): string {
    return defaultWalletChoice([currency], wallets.value, remembered(), hints)[currency] ?? ''
  }

  // Las billeteras para las monedas que trae un archivo.
  function choiceFor(parsed: ParsedImport): WalletChoice {
    const currencies = currenciesInUse(parsed, wallets.value)
    return defaultWalletChoice(currencies, wallets.value, remembered(), parsed.walletHints)
  }

  function chooseWallet(currency: string, walletId: string) {
    choice.value = { ...choice.value, [currency]: walletId }
    preference.byCurrency = { ...preference.byCurrency, [currency]: walletId }
    saveImportWalletPreference(preference)
  }

  // Configuracion de las ordenes P2P sin moneda local.
  function chooseP2pWallet(side: keyof P2pWallets, walletId: string) {
    p2pWallets.value = { ...p2pWallets.value, [side]: walletId }
    preference.p2p = { ...preference.p2p, [side]: walletId }
    saveImportWalletPreference(preference)
  }

  return { wallets, choice, p2pWallets, suggestedWallet, choiceFor, chooseWallet, chooseP2pWallet }
}
