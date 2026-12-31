// Registrar en el servidor lo que dice el plan.

// ---------- Importaciones ----------
import { createTransactionsBulk } from '../../../services/transactions/transactions.service'
import { transferBetweenWallets } from '../../../services/wallets/wallets.service'
import type { PlannedRow } from '../../../utils/fileImport'
import { chunks, errorMessage, ImportCancelledError, statusOf } from './shared/requests'
import type { ImportRequests } from './shared/requests'
import type { ImportOutcome, ImportOutcomeItem } from './shared/types'

// ---------- Constantes ----------
// El backend admite hasta 100 movimientos por lote.
const BULK_SIZE = 100
const DUPLICATE_STATUS = 409
const DUPLICATE_BATCH =
  'Uno de los movimientos de este grupo ya estaba registrado, así que no se importó ninguno del grupo. Vuelve a cargar el archivo para saltar los repetidos.'
const INTERRUPTED = 'No se importó: saliste de la pantalla antes de terminar.'

// ---------- Interfaces y tipos ----------
type Operation<T extends 'transfer' | 'movement'> = Extract<NonNullable<PlannedRow['operation']>, { type: T }>

interface Sending {
  result: ImportOutcome
  requests: ImportRequests
  onProgress: (done: number) => void
}

// ---------- Funciones ----------
function item(planned: PlannedRow, reason = ''): ImportOutcomeItem {
  return { line: planned.row.line, label: planned.row.label, reference: planned.row.reference, reason }
}

// Gastos e ingresos en lotes (cada lote es todo o nada en el backend).
async function sendMovements(movements: PlannedRow[], { result, requests, onProgress }: Sending) {
  for (const batch of chunks(movements, BULK_SIZE)) {
    if (requests.isCancelled()) return
    try {
      const params = batch.map((entry) => (entry.operation as Operation<'movement'>).params)
      await requests.send(() => createTransactionsBulk(params))
      result.imported.push(...batch.map((entry) => item(entry)))
    } catch (err) {
      if (err instanceof ImportCancelledError) return
      const reason = statusOf(err) === DUPLICATE_STATUS ? DUPLICATE_BATCH : errorMessage(err, 'No se pudo registrar.')
      result.failed.push(...batch.map((entry) => item(entry, reason)))
    }
    onProgress(batch.length)
  }
}

// De a una y en orden cronologico: cada una valida el saldo que dejaron las anteriores.
async function sendTransfers(transfers: PlannedRow[], { result, requests, onProgress }: Sending) {
  for (const entry of transfers) {
    if (requests.isCancelled()) return
    try {
      await requests.send(() => transferBetweenWallets((entry.operation as Operation<'transfer'>).params))
      result.imported.push(item(entry))
    } catch (err) {
      if (err instanceof ImportCancelledError) return
      if (statusOf(err) === DUPLICATE_STATUS) result.skipped.push(item(entry, 'Ya estaba registrada en Berry.'))
      else result.failed.push(item(entry, errorMessage(err, 'No se pudo hacer la transferencia.')))
    }
    onProgress(1)
  }
}

function markInterrupted(pending: PlannedRow[], result: ImportOutcome) {
  result.interrupted = true
  const handled = new Set([...result.imported, ...result.failed, ...result.skipped].map((entry) => entry.line))
  for (const entry of pending) if (!handled.has(entry.row.line)) result.failed.push(item(entry, INTERRUPTED))
}

export function emptyOutcome(plan: PlannedRow[], fileName: string): ImportOutcome {
  const skipped = plan.filter((entry) => !entry.operation).map((entry) => item(entry, entry.skipReason ?? ''))
  return { fileName, imported: [], skipped, failed: [], interrupted: false }
}

export const importableCount = (plan: PlannedRow[]) => plan.filter((entry) => entry.operation).length

// Llena `result` a medida que avanza, para que se pueda mostrar aunque algo falle.
export async function sendPlan(plan: PlannedRow[], sending: Sending) {
  const movements = plan.filter((entry) => entry.operation?.type === 'movement')
  const transfers = plan.filter((entry) => entry.operation?.type === 'transfer')
  await sendMovements(movements, sending)
  await sendTransfers(transfers, sending)
  if (sending.requests.isCancelled()) markInterrupted([...movements, ...transfers], sending.result)
  sending.result.skipped.sort((a, b) => a.line - b.line)
  sending.result.failed.sort((a, b) => a.line - b.line)
}
