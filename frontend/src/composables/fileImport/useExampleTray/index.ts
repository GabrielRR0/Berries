// La bandeja de "Probar con un ejemplo": la misma forma que la real, pero todo en memoria. No
// llama al servidor ni toca billeteras.

// ---------- Importaciones ----------
import { ref, shallowRef } from 'vue'
import type { AnswerParams, Tray } from '../../../services/imports/interfaces/imports.interface'
import { useToast } from '../../toast/useToast'
import type { ImportTray } from '../useImportTray'
import { useTrayView } from '../useImportTray/view'
import { answered } from './answer'
import { EXAMPLE_WALLETS, exampleTray } from './data'

// ---------- Funciones ----------
export function useExampleTray(): ImportTray & { wallets: typeof EXAMPLE_WALLETS } {
  const { showToast } = useToast()
  const tray = shallowRef<Tray>(exampleTray())
  const view = useTrayView(tray)

  async function answer(params: AnswerParams) {
    const items = tray.value.items.map((item) => (params.ids.includes(item.id) ? answered(item, params) : item))
    tray.value = { ...tray.value, items }
    return true
  }

  async function confirm() {
    const count = view.ready.value.length
    tray.value = { ...tray.value, items: tray.value.items.filter((item) => item.status !== 'ready') }
    showToast(`Era un ejemplo: con tus archivos, aquí se guardarían ${count} movimientos.`, 'success')
  }

  // En el ejemplo no hay archivos subidos.
  const nothing = async () => {}

  return {
    tray,
    busy: ref(false),
    savedWallets: ref<string[]>([]),
    ...view,
    answer,
    confirm,
    load: async () => true,
    receive: (next: Tray) => (tray.value = next),
    discard: async () => true,
    undo: nothing,
    wallets: EXAMPLE_WALLETS,
  }
}
