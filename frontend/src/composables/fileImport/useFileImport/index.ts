// ENTRADA de la importacion en la pantalla: leer un .pdf, .xlsx o .csv, proponer las billeteras,
// mostrar que se importa y que se salta (con el motivo) y registrar.
//
// Recorrido: loadFile -> (el usuario revisa: settings) -> runImport.

// ---------- Importaciones ----------
import { computed, ref, shallowRef } from 'vue'
import { useTransactionsStore } from '../../../stores/transactions.store'
import { useWalletsStore } from '../../../stores/wallets.store'
import { displayFileName, openImportFile, planImport, runExclusiveImport, summarizePlan } from '../../../utils/fileImport'
import type { ParsedImport, PlannedRow } from '../../../utils/fileImport'
import { useToast } from '../../toast/useToast'
import { findDuplicates } from './duplicates'
import { errorMessage, useImportRequests } from './shared/requests'
import { emptyOutcome, importableCount, sendPlan } from './send'
import { useImportSettings } from './settings'
import type { ImportOutcome, ImportPhase } from './shared/types'

// ---------- Constantes ----------
const BUSY = 'Ya hay una importación en curso en otra pestaña. Espera a que termine y vuelve a intentarlo.'

// ---------- Funciones ----------
export function useFileImport() {
  const walletsStore = useWalletsStore()
  const transactionsStore = useTransactionsStore()
  // Errores y bloqueos se avisan con la notificacion de Berry (ToastBanner), no con el navegador.
  const { showToast } = useToast()
  const requests = useImportRequests()

  const phase = ref<ImportPhase>('idle')
  const fileName = ref('')
  const error = ref('')
  const parsed = shallowRef<ParsedImport | null>(null)
  const importKeys = shallowRef<Map<string, string>>(new Map())
  const registeredRowIds = shallowRef<Set<string>>(new Set())
  const progress = ref({ done: 0, total: 0 })
  const outcome = ref<ImportOutcome | null>(null)
  // Una lectura que termina despues de elegir otro archivo no pisa la nueva.
  let loadToken = 0

  const settings = useImportSettings(parsed, phase)
  const { excluded, manualAmounts, ...choices } = settings

  const planned = computed<PlannedRow[]>(() =>
    parsed.value
      ? planImport({
          parsed: parsed.value,
          wallets: settings.wallets.value,
          choice: settings.choice.value,
          importKeys: importKeys.value,
          registeredRowIds: registeredRowIds.value,
          p2pWallets: settings.p2pWallets.value,
          manualAmounts: manualAmounts.value,
          excluded: excluded.value,
        })
      : [],
  )
  const summary = computed(() => summarizePlan(planned.value))
  const canImport = computed(() => phase.value === 'ready' && summary.value.toImport > 0)

  function fail(message: string) {
    error.value = message
    showToast(message, 'error')
  }

  // ---------- Paso 1: leer el archivo ----------
  function clearFile() {
    error.value = ''
    parsed.value = null
    outcome.value = null
    manualAmounts.value = new Map()
  }

  // Deja en pantalla lo leido (de un archivo o de un borrador). Lo ya registrado se comprueba
  // siempre contra el servidor.
  async function open(name: string, read: () => Promise<ParsedImport>, typed: [string, number][] = []) {
    if (phase.value === 'importing') return
    const token = ++loadToken
    clearFile()
    phase.value = 'reading'
    fileName.value = name
    try {
      const result = await read()
      const duplicates = await findDuplicates(result, requests)
      if (token !== loadToken) return
      importKeys.value = duplicates.keys
      registeredRowIds.value = duplicates.registered
      manualAmounts.value = new Map(typed)
      parsed.value = result
      phase.value = 'ready'
    } catch (err) {
      if (token !== loadToken) return
      phase.value = 'idle'
      fail(errorMessage(err, 'No se pudo leer el archivo.'))
    }
  }

  const loadFile = (file: File) => open(displayFileName(file.name), () => openImportFile(file))

  // Volver a un borrador guardado.
  const restore = (saved: { fileName: string; parsed: ParsedImport; manualAmounts: [string, number][] }) =>
    open(saved.fileName, async () => saved.parsed, saved.manualAmounts)

  // ---------- Paso 2: registrar ----------
  async function send(): Promise<ImportOutcome> {
    const plan = planned.value
    const result = emptyOutcome(plan, fileName.value)
    progress.value = { done: 0, total: importableCount(plan) }
    const onProgress = (done: number) => (progress.value = { ...progress.value, done: progress.value.done + done })
    try {
      await sendPlan(plan, { result, requests, onProgress })
      return result
    } finally {
      outcome.value = result
      phase.value = 'done'
      await Promise.allSettled([walletsStore.fetchWallets({ force: true }), transactionsStore.fetchTransactions({ force: true })])
    }
  }

  async function runImport(): Promise<ImportOutcome | null> {
    if (!canImport.value) return null
    // El candado se toma antes de cualquier espera: un doble clic no importa dos veces.
    phase.value = 'importing'
    error.value = ''
    const run = await runExclusiveImport(send)
    if (run.ran) return run.value
    phase.value = 'ready'
    fail(BUSY)
    return null
  }

  // ---------- Salir o empezar de nuevo ----------
  function reset() {
    if (phase.value === 'importing') return
    loadToken += 1
    clearFile()
    phase.value = 'idle'
    importKeys.value = new Map()
    registeredRowIds.value = new Set()
    progress.value = { done: 0, total: 0 }
  }

  // Al salir de la pantalla: las transferencias que faltan no se envian.
  function cancel() {
    loadToken += 1
    requests.cancel()
  }

  return {
    ...choices,
    manualAmounts,
    restore,
    phase,
    fileName,
    error,
    parsed,
    planned,
    summary,
    canImport,
    progress,
    throttled: requests.throttled,
    outcome,
    loadFile,
    runImport,
    reset,
    cancel,
  }
}

// ---------- Lo que se usa desde fuera ----------
export { RATE_LIMIT_WAIT_MS } from './shared/requests'
export type { ImportOutcome } from './shared/types'
