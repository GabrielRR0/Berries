import { computed, ref, shallowRef, watch } from 'vue'
import { checkDuplicates, createTransactionsBulk } from '../../services/transactions/transactions.service'
import { transferBetweenWallets } from '../../services/wallets/wallets.service'
import { useTransactionsStore } from '../../stores/transactions.store'
import { useWalletsStore } from '../../stores/wallets.store'
import { useToast } from '../toast/useToast'
import { parseImportTable } from '../../utils/fileImport/detectProfile'
import {
  currenciesInUse,
  defaultP2pWallets,
  defaultWalletChoice,
  importFingerprint,
  p2pSidesInUse,
  planImport,
} from '../../utils/fileImport/importPlan'
import type { P2pWallets, PlannedRow, WalletChoice } from '../../utils/fileImport/importPlan'
import { excludedGroups, groupOptions } from '../../utils/fileImport/importGroups'
import type { ImportGroupId, ImportGroupPreference } from '../../utils/fileImport/importGroups'
import {
  loadImportWalletPreference,
  saveImportWalletPreference,
} from '../../utils/fileImport/importWalletPreferenceStorage'
import { summarizePlan } from '../../utils/fileImport/importSummary'
import { runExclusiveImport } from '../../utils/fileImport/importTabLock'
import { ImportFileError, readTableFile } from '../../utils/fileImport/readTable'
import type { ParsedImport } from '../../utils/fileImport/types'
import { hashFingerprint } from '../../utils/screenshotScan/rowFingerprint'

export type ImportPhase = 'idle' | 'reading' | 'ready' | 'importing' | 'done'

export interface ImportOutcomeItem {
  line: number
  label: string
  // Numero de orden o referencia de la fila (para saber cual es sin abrir el archivo).
  reference: string | null
  reason: string
}

export interface ImportOutcome {
  fileName: string
  imported: ImportOutcomeItem[]
  skipped: ImportOutcomeItem[]
  failed: ImportOutcomeItem[]
  // true si se salio de la pantalla antes de terminar.
  interrupted: boolean
}

// El backend admite hasta 100 movimientos por lote y 300 claves por consulta de duplicados.
const BULK_SIZE = 100
const DUPLICATE_CHECK_SIZE = 300
const DUPLICATE_STATUS = 409
// El backend admite 60 pedidos por minuto por cliente (ventana fija, ver rate_limits.py) y un
// historial P2P trae cerca de 100 transferencias, que van de a una. Ante un 429 se espera a la
// ventana siguiente y se reintenta el mismo pedido, sin contarlo como error.
const RATE_LIMIT_STATUS = 429
export const RATE_LIMIT_WAIT_MS = 20_000
const RATE_LIMIT_RETRIES = 4

// Se salio de la pantalla durante una espera: el pedido no se envio.
class ImportCancelledError extends Error {}

function chunks<T>(items: T[], size: number): T[][] {
  const out: T[][] = []
  for (let index = 0; index < items.length; index += size) out.push(items.slice(index, index + size))
  return out
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback
}

function statusOf(error: unknown): number | null {
  const status = (error as { status?: unknown } | null)?.status
  return typeof status === 'number' ? status : null
}

type Operation<T extends 'transfer' | 'movement'> = Extract<NonNullable<PlannedRow['operation']>, { type: T }>

// Solo las elecciones ya hechas (no vacias), para no tapar lo guardado con un ''.
function pickSet<T extends object>(value: T): Partial<T> {
  return Object.fromEntries(Object.entries(value).filter(([, id]) => id)) as Partial<T>
}

function item(planned: PlannedRow, reason = ''): ImportOutcomeItem {
  return { line: planned.row.line, label: planned.row.label, reference: planned.row.reference, reason }
}

// Importar movimientos y transferencias desde un .xlsx o .csv: leer el archivo, proponer las
// billeteras, mostrar que se importa y que se salta (con el motivo) y registrar.
export function useFileImport() {
  const walletsStore = useWalletsStore()
  const transactionsStore = useTransactionsStore()
  // Errores y bloqueos se avisan con la notificacion de Berry (ToastBanner), no con el navegador.
  const { showToast } = useToast()

  const phase = ref<ImportPhase>('idle')
  const fileName = ref('')
  const error = ref('')
  const parsed = shallowRef<ParsedImport | null>(null)
  const importKeys = shallowRef<Map<string, string>>(new Map())
  const registeredRowIds = shallowRef<Set<string>>(new Set())
  // Lo elegido en importaciones anteriores (por moneda y para las ordenes P2P) es el punto de partida.
  const preference = loadImportWalletPreference()
  const choice = ref<WalletChoice>({})
  const p2pWallets = ref<P2pWallets>({ sellTo: '', buyFrom: '' })
  // Tipos de movimiento activados o desactivados en "Qué importar" (se recuerdan).
  const groupPreference = ref<ImportGroupPreference>({ ...preference.groups })
  // id de fila -> monto del otro lado de una orden P2P, escrito a mano.
  const manualAmounts = shallowRef<Map<string, number>>(new Map())
  const progress = ref({ done: 0, total: 0 })
  const outcome = ref<ImportOutcome | null>(null)
  // Una lectura que termina despues de elegir otro archivo no pisa la nueva.
  let loadToken = 0
  let cancelled = false
  // true mientras se espera por el limite de pedidos por minuto (la pantalla lo explica).
  const throttled = ref(false)
  let wakeUp: (() => void) | null = null

  function pause(ms: number): Promise<void> {
    return new Promise((resolve) => {
      const timer = setTimeout(done, ms)
      function done() {
        clearTimeout(timer)
        wakeUp = null
        resolve()
      }
      wakeUp = done
    })
  }

  async function sendRespectingRateLimit<T>(send: () => Promise<T>): Promise<T> {
    for (let attempt = 0; ; attempt += 1) {
      if (cancelled) throw new ImportCancelledError()
      try {
        return await send()
      } catch (err) {
        if (statusOf(err) !== RATE_LIMIT_STATUS || attempt >= RATE_LIMIT_RETRIES) throw err
        throttled.value = true
        try {
          await pause(RATE_LIMIT_WAIT_MS)
        } finally {
          throttled.value = false
        }
      }
    }
  }

  const wallets = computed(() => walletsStore.wallets)
  const groups = computed(() => (parsed.value ? groupOptions(parsed.value, groupPreference.value) : []))
  const excluded = computed(() => (parsed.value ? excludedGroups(parsed.value, groupPreference.value) : new Set<ImportGroupId>()))
  const currencies = computed(() => (parsed.value ? currenciesInUse(parsed.value, wallets.value, excluded.value) : []))

  watch(
    [currencies, wallets],
    () => {
      choice.value = defaultWalletChoice(currencies.value, wallets.value, { ...preference.byCurrency, ...(pickSet(choice.value) as WalletChoice) })
      p2pWallets.value = defaultP2pWallets(wallets.value, { ...preference.p2p, ...pickSet(p2pWallets.value) })
    },
    { immediate: true },
  )
  const p2pSides = computed(() => (parsed.value ? p2pSidesInUse(parsed.value, excluded.value) : { sell: false, buy: false }))

  const planned = computed<PlannedRow[]>(() =>
    parsed.value
      ? planImport({
          parsed: parsed.value,
          wallets: wallets.value,
          choice: choice.value,
          fileName: fileName.value,
          importKeys: importKeys.value,
          registeredRowIds: registeredRowIds.value,
          p2pWallets: p2pWallets.value,
          manualAmounts: manualAmounts.value,
          excluded: excluded.value,
        })
      : [],
  )
  const summary = computed(() => summarizePlan(planned.value))
  const missingWallets = computed(() => [
    ...currencies.value.filter((currency) => !choice.value[currency]),
    ...(p2pSides.value.sell && !p2pWallets.value.sellTo ? ['p2p-sell'] : []),
    ...(p2pSides.value.buy && !p2pWallets.value.buyFrom ? ['p2p-buy'] : []),
  ])
  const canImport = computed(() => phase.value === 'ready' && summary.value.toImport > 0)

  async function findRegistered(keys: Map<string, string>): Promise<Set<string>> {
    const existing = new Set<string>()
    for (const batch of chunks([...new Set(keys.values())], DUPLICATE_CHECK_SIZE)) {
      for (const key of await sendRespectingRateLimit(() => checkDuplicates(batch, { strict: true }))) existing.add(key)
    }
    const rowIds = new Set<string>()
    for (const [rowId, key] of keys) if (existing.has(key)) rowIds.add(rowId)
    return rowIds
  }

  async function loadFile(file: File) {
    if (phase.value === 'importing') return
    const token = ++loadToken
    phase.value = 'reading'
    error.value = ''
    outcome.value = null
    parsed.value = null
    manualAmounts.value = new Map()
    fileName.value = file.name
    try {
      const result = parseImportTable(await readTableFile(file), file.name)
      if (result.rows.length === 0) throw new ImportFileError('El archivo no trae filas con datos debajo de los encabezados.')
      const keys = new Map<string, string>()
      for (const row of result.rows) {
        const raw = importFingerprint(row, result.profile)
        if (!raw) continue
        const hash = await hashFingerprint(raw)
        // Sin huella el servidor no puede rechazar lo ya importado: importar dos veces duplicaria.
        if (!hash) {
          throw new ImportFileError('Este navegador no puede comprobar repetidos en esta conexión. Abre Berry desde su dirección https e inténtalo de nuevo.')
        }
        keys.set(row.id, hash)
      }
      const registered = await findRegistered(keys)
      if (token !== loadToken) return
      importKeys.value = keys
      registeredRowIds.value = registered
      parsed.value = result
      phase.value = 'ready'
    } catch (err) {
      if (token !== loadToken) return
      phase.value = 'idle'
      error.value = errorMessage(err, 'No se pudo leer el archivo.')
      showToast(error.value, 'error')
    }
  }

  function chooseWallet(currency: string, walletId: string) {
    if (phase.value !== 'ready') return
    choice.value = { ...choice.value, [currency]: walletId }
    preference.byCurrency = { ...preference.byCurrency, [currency]: walletId }
    saveImportWalletPreference(preference)
  }

  // Configuracion global de las ordenes P2P sin moneda local: se recuerda para las proximas.
  function chooseP2pWallet(side: keyof P2pWallets, walletId: string) {
    if (phase.value !== 'ready') return
    p2pWallets.value = { ...p2pWallets.value, [side]: walletId }
    preference.p2p = { ...preference.p2p, [side]: walletId }
    saveImportWalletPreference(preference)
  }

  function toggleGroup(id: ImportGroupId, on: boolean) {
    if (phase.value !== 'ready') return
    groupPreference.value = { ...groupPreference.value, [id]: on }
    preference.groups = { ...preference.groups, [id]: on }
    saveImportWalletPreference(preference)
  }

  function setManualAmount(rowId: string, value: number | null) {
    if (phase.value !== 'ready') return
    const next = new Map(manualAmounts.value)
    if (value !== null && Number.isFinite(value) && value > 0) next.set(rowId, value)
    else next.delete(rowId)
    manualAmounts.value = next
  }

  async function runImport(): Promise<ImportOutcome | null> {
    if (!canImport.value) return null
    // El candado se toma antes de cualquier espera: un doble clic no importa dos veces.
    phase.value = 'importing'
    error.value = ''
    const run = await runExclusiveImport(sendPlanned)
    if (run.ran) return run.value
    phase.value = 'ready'
    error.value = 'Ya hay una importación en curso en otra pestaña. Espera a que termine y vuelve a intentarlo.'
    showToast(error.value, 'error')
    return null
  }

  async function sendPlanned(): Promise<ImportOutcome> {
    const plan = planned.value
    const result: ImportOutcome = {
      fileName: fileName.value,
      imported: [],
      skipped: plan.filter((entry) => !entry.operation).map((entry) => item(entry, entry.skipReason ?? '')),
      failed: [],
      interrupted: false,
    }
    const movements = plan.filter((entry) => entry.operation?.type === 'movement')
    const transfers = plan.filter((entry) => entry.operation?.type === 'transfer')
    progress.value = { done: 0, total: movements.length + transfers.length }

    try {
      // Gastos e ingresos en lotes (cada lote es todo o nada en el backend).
      for (const batch of chunks(movements, BULK_SIZE)) {
        if (cancelled) break
        try {
          await sendRespectingRateLimit(() => createTransactionsBulk(batch.map((entry) => (entry.operation as Operation<'movement'>).params)))
          result.imported.push(...batch.map((entry) => item(entry)))
        } catch (err) {
          if (err instanceof ImportCancelledError) break
          const reason =
            statusOf(err) === DUPLICATE_STATUS
              ? 'Uno de los movimientos de este grupo ya estaba registrado, así que no se importó ninguno del grupo. Vuelve a cargar el archivo para saltar los repetidos.'
              : errorMessage(err, 'No se pudo registrar.')
          result.failed.push(...batch.map((entry) => item(entry, reason)))
        }
        progress.value = { ...progress.value, done: progress.value.done + batch.length }
      }

      // Transferencias de a una y en orden cronologico: cada una valida el saldo que dejaron las anteriores.
      for (const entry of transfers) {
        if (cancelled) break
        const operation = entry.operation as Operation<'transfer'>
        try {
          await sendRespectingRateLimit(() => transferBetweenWallets(operation.params))
          result.imported.push(item(entry))
        } catch (err) {
          if (err instanceof ImportCancelledError) break
          if (statusOf(err) === DUPLICATE_STATUS) result.skipped.push(item(entry, 'Ya estaba registrada en Berry.'))
          else result.failed.push(item(entry, errorMessage(err, 'No se pudo hacer la transferencia.')))
        }
        progress.value = { ...progress.value, done: progress.value.done + 1 }
      }

      if (cancelled) {
        result.interrupted = true
        const handled = new Set([...result.imported, ...result.failed, ...result.skipped].map((entry) => entry.line))
        for (const entry of [...movements, ...transfers]) {
          if (!handled.has(entry.row.line)) result.failed.push(item(entry, 'No se importó: saliste de la pantalla antes de terminar.'))
        }
      }
      result.skipped.sort((a, b) => a.line - b.line)
      result.failed.sort((a, b) => a.line - b.line)
      return result
    } finally {
      outcome.value = result
      phase.value = 'done'
      await Promise.allSettled([walletsStore.fetchWallets({ force: true }), transactionsStore.fetchTransactions({ force: true })])
    }
  }

  function reset() {
    if (phase.value === 'importing') return
    loadToken += 1
    phase.value = 'idle'
    error.value = ''
    parsed.value = null
    outcome.value = null
    importKeys.value = new Map()
    registeredRowIds.value = new Set()
    manualAmounts.value = new Map()
    progress.value = { done: 0, total: 0 }
  }

  // Al salir de la pantalla: las transferencias que faltan no se envian.
  function cancel() {
    cancelled = true
    loadToken += 1
    wakeUp?.()
  }

  return {
    phase,
    fileName,
    error,
    parsed,
    choice,
    currencies,
    p2pWallets,
    p2pSides,
    groups,
    planned,
    summary,
    missingWallets,
    canImport,
    progress,
    throttled,
    outcome,
    wallets,
    loadFile,
    chooseWallet,
    chooseP2pWallet,
    toggleGroup,
    setManualAmount,
    runImport,
    reset,
    cancel,
  }
}
