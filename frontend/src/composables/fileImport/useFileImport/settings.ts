// Lo que el usuario elige: billeteras, que importar y montos escritos a mano. Lo elegido en
// importaciones anteriores es el punto de partida.

// ---------- Importaciones ----------
import { computed, ref, shallowRef, watch } from 'vue'
import type { Ref, ShallowRef } from 'vue'
import { useWalletsStore } from '../../../stores/wallets.store'
import {
  currenciesInUse,
  defaultP2pWallets,
  defaultWalletChoice,
  excludedGroups,
  groupOptions,
  loadImportWalletPreference,
  p2pSidesInUse,
  saveImportWalletPreference,
} from '../../../utils/fileImport'
import type { ImportGroupId, ImportGroupPreference, P2pWallets, ParsedImport, WalletChoice } from '../../../utils/fileImport'
import type { ImportPhase } from './shared/types'

// ---------- Funciones ----------
// Solo las elecciones ya hechas (no vacias), para no tapar lo guardado con un ''.
function pickSet<T extends object>(value: T): Partial<T> {
  return Object.fromEntries(Object.entries(value).filter(([, id]) => id)) as Partial<T>
}

export function useImportSettings(parsed: ShallowRef<ParsedImport | null>, phase: Ref<ImportPhase>) {
  const walletsStore = useWalletsStore()
  const preference = loadImportWalletPreference()
  const choice = ref<WalletChoice>({})
  const p2pWallets = ref<P2pWallets>({ sellTo: '', buyFrom: '' })
  // Tipos de movimiento activados o desactivados en "Qué importar" (se recuerdan).
  const groupPreference = ref<ImportGroupPreference>({ ...preference.groups })
  // id de fila -> monto del otro lado de una orden P2P, escrito a mano.
  const manualAmounts = shallowRef<Map<string, number>>(new Map())

  const wallets = computed(() => walletsStore.wallets)
  const groups = computed(() => (parsed.value ? groupOptions(parsed.value, groupPreference.value) : []))
  const excluded = computed(() => (parsed.value ? excludedGroups(parsed.value, groupPreference.value) : new Set<ImportGroupId>()))
  const currencies = computed(() => (parsed.value ? currenciesInUse(parsed.value, wallets.value, excluded.value) : []))
  const p2pSides = computed(() => (parsed.value ? p2pSidesInUse(parsed.value, excluded.value) : { sell: false, buy: false }))
  const missingWallets = computed(() => [
    ...currencies.value.filter((currency) => !choice.value[currency]),
    ...(p2pSides.value.sell && !p2pWallets.value.sellTo ? ['p2p-sell'] : []),
    ...(p2pSides.value.buy && !p2pWallets.value.buyFrom ? ['p2p-buy'] : []),
  ])

  // Propone billeteras cada vez que cambian las monedas del archivo o las billeteras.
  function suggestWallets() {
    const kept = { ...preference.byCurrency, ...(pickSet(choice.value) as WalletChoice) }
    choice.value = defaultWalletChoice(currencies.value, wallets.value, kept, parsed.value?.walletHints)
    p2pWallets.value = defaultP2pWallets(wallets.value, { ...preference.p2p, ...pickSet(p2pWallets.value) })
  }
  watch([currencies, wallets], suggestWallets, { immediate: true })

  // Las billeteras se pueden elegir antes de subir el archivo o al revisarlo, nunca a mitad de una
  // lectura o de un envio.
  const locked = () => phase.value !== 'ready' && phase.value !== 'idle'

  // La billetera que se usaria para una moneda, aunque todavia no haya archivo.
  function suggestedWallet(currency: string, hints: string[] = []): string {
    const kept = { ...preference.byCurrency, ...(pickSet(choice.value) as WalletChoice) }
    return defaultWalletChoice([currency], wallets.value, kept, hints)[currency] ?? ''
  }

  function chooseWallet(currency: string, walletId: string) {
    if (locked()) return
    choice.value = { ...choice.value, [currency]: walletId }
    preference.byCurrency = { ...preference.byCurrency, [currency]: walletId }
    saveImportWalletPreference(preference)
  }

  // Configuracion global de las ordenes P2P sin moneda local.
  function chooseP2pWallet(side: keyof P2pWallets, walletId: string) {
    if (locked()) return
    p2pWallets.value = { ...p2pWallets.value, [side]: walletId }
    preference.p2p = { ...preference.p2p, [side]: walletId }
    saveImportWalletPreference(preference)
  }

  function toggleGroup(id: ImportGroupId, on: boolean) {
    if (locked()) return
    groupPreference.value = { ...groupPreference.value, [id]: on }
    preference.groups = { ...preference.groups, [id]: on }
    saveImportWalletPreference(preference)
  }

  function setManualAmount(rowId: string, value: number | null) {
    if (locked()) return
    const next = new Map(manualAmounts.value)
    if (value !== null && Number.isFinite(value) && value > 0) next.set(rowId, value)
    else next.delete(rowId)
    manualAmounts.value = next
  }

  return {
    wallets,
    choice,
    p2pWallets,
    p2pSides,
    currencies,
    groups,
    excluded,
    manualAmounts,
    missingWallets,
    chooseWallet,
    chooseP2pWallet,
    suggestedWallet,
    toggleGroup,
    setManualAmount,
  }
}
