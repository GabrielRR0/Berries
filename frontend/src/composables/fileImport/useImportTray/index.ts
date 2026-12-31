// ENTRADA de la bandeja en la pantalla: cargarla, responder preguntas, guardar y deshacer.

// ---------- Importaciones ----------
import { ref, shallowRef } from 'vue'
import { answerItems, confirmImports, discardBatch, getTray, undoBatch } from '../../../services/imports/imports.service'
import type { AnswerParams, Tray } from '../../../services/imports/interfaces/imports.interface'
import { useTransactionsStore } from '../../../stores/transactions.store'
import { useWalletsStore } from '../../../stores/wallets.store'
import { useToast } from '../../toast/useToast'
import { useTrayView } from './view'

// ---------- Funciones ----------
export function useImportTray() {
  const walletsStore = useWalletsStore()
  const transactionsStore = useTransactionsStore()
  const { showToast } = useToast()

  const tray = shallowRef<Tray>({ items: [], batches: [] })
  const busy = ref(false)

  // Cuentas en las que se guardo algo en esta visita: se ofrece cuadrar su saldo.
  const savedWallets = ref<string[]>([])

  // Una accion a la vez; el error se avisa y la bandeja queda como estaba.
  async function run(action: () => Promise<void>): Promise<boolean> {
    if (busy.value) return false
    busy.value = true
    try {
      await action()
      return true
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo completar.', 'error')
      return false
    } finally {
      busy.value = false
    }
  }

  const refreshBalances = () =>
    Promise.allSettled([walletsStore.fetchWallets({ force: true }), transactionsStore.fetchTransactions({ force: true })])

  const load = () => run(async () => void (tray.value = await getTray()))
  const answer = (params: AnswerParams) => run(async () => void (tray.value = await answerItems(params)))
  const discard = (batchId: string) => run(async () => void (tray.value = await discardBatch(batchId)))

  async function undo(batchId: string) {
    await run(async () => {
      tray.value = await undoBatch(batchId)
      showToast('Listo: se deshizo y tus saldos volvieron.', 'success')
    })
    await refreshBalances()
  }

  // El servidor guarda por tramos; se repite hasta que no quede nada listo.
  async function confirm() {
    let saved = 0
    const touched = tray.value.items
      .filter((item) => item.status === 'ready')
      .flatMap((item) => [item.walletId, item.counterWalletId])
    await run(async () => {
      for (;;) {
        const result = await confirmImports()
        saved += result.confirmed
        tray.value = result.tray
        if (result.remaining === 0 || result.confirmed === 0) break
      }
    })
    if (saved > 0) savedWallets.value = [...new Set([...savedWallets.value, ...touched.filter((id) => id !== null)])]
    if (saved > 0) showToast(`Guardé ${saved} ${saved === 1 ? 'movimiento' : 'movimientos'}.`, 'success')
    await refreshBalances()
  }

  const receive = (next: Tray) => (tray.value = next)

  return { tray, busy, savedWallets, ...useTrayView(tray), load, receive, answer, confirm, discard, undo }
}

export type ImportTray = ReturnType<typeof useImportTray>
export type { Question, QuestionType } from './questions'
