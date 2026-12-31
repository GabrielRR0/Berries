// Servicio de la bandeja de importaciones (/api/imports).

// ---------- Importaciones ----------
import { useAuthStore } from '../../stores/auth.store'
import type {
  AnswerParams,
  BankRequest,
  BankRequestInput,
  BatchResult,
  ConfirmResult,
  ImportOptions,
  ImportRule,
  Tray,
  TrayItem,
  TrayRowInput,
} from './interfaces/imports.interface'

// ---------- Constantes ----------
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? ''

// ---------- Errores ----------
export class ImportsApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ImportsApiError'
    this.status = status
  }
}

// ---------- Conversion ----------
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Wire = any

const amountOf = (value: number | string | null) => (value === null ? null : Number(value))

function mapItem(wire: Wire): TrayItem {
  return {
    id: wire.id,
    batchId: wire.batch_id,
    source: wire.source,
    line: wire.line,
    group: wire.group,
    originalKind: wire.original_kind,
    kind: wire.kind,
    status: wire.status,
    reason: wire.reason,
    matchedItemId: wire.matched_item_id,
    walletId: wire.wallet_id,
    counterWalletId: wire.counter_wallet_id,
    amount: amountOf(wire.amount),
    counterAmount: amountOf(wire.counter_amount),
    fee: Number(wire.fee),
    occurredOn: wire.occurred_on,
    label: wire.label,
    answered: wire.answered,
    questionKey: wire.question_key,
  }
}

function mapTray(wire: Wire): Tray {
  return {
    items: wire.items.map(mapItem),
    batches: wire.batches.map((batch: Wire) => ({
      id: batch.id,
      source: batch.source,
      createdAt: batch.created_at,
      pending: batch.pending,
      confirmed: batch.confirmed,
    })),
  }
}

function rowPayload(row: TrayRowInput) {
  return {
    line: row.line,
    kind: row.kind,
    group: row.group,
    wallet_id: row.walletId,
    counter_wallet_id: row.counterWalletId,
    amount: row.amount,
    counter_amount: row.counterAmount,
    fee: row.fee,
    occurred_at: row.occurredAt,
    occurred_on: row.occurredOn,
    label: row.label,
    detail: row.detail,
    category: row.category,
    import_key: row.importKey,
    alternate_keys: row.alternateKeys,
  }
}

// ---------- Pedidos ----------
async function request(path: string, fallback: string, method = 'GET', body?: unknown): Promise<Wire> {
  const response = await fetch(`${API_BASE_URL}/api/imports${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${useAuthStore().token}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!response.ok) {
    const detail = (await response.json().catch(() => null))?.detail
    throw new ImportsApiError(typeof detail === 'string' ? detail : fallback, response.status)
  }
  return response.status === 204 ? null : response.json()
}

export async function getTray(): Promise<Tray> {
  return mapTray(await request('/tray', 'No se pudo cargar lo pendiente.'))
}

export async function sendBatch(source: string, rows: TrayRowInput[]): Promise<BatchResult> {
  const wire = await request('/batches', 'No se pudo enviar el archivo.', 'POST', { source, rows: rows.map(rowPayload) })
  return { added: wire.added, alreadyKnown: wire.already_known, tray: mapTray(wire.tray) }
}

export async function answerItems(params: AnswerParams): Promise<Tray> {
  const { walletId, ...rest } = params
  return mapTray(await request('/items/answer', 'No se pudo guardar tu respuesta.', 'POST', { ...rest, wallet_id: walletId }))
}

export async function confirmImports(): Promise<ConfirmResult> {
  const wire = await request('/confirm', 'No se pudo guardar.', 'POST')
  return { confirmed: wire.confirmed, remaining: wire.remaining, tray: mapTray(wire.tray) }
}

export async function discardBatch(batchId: string): Promise<Tray> {
  return mapTray(await request(`/batches/${batchId}`, 'No se pudo quitar el archivo.', 'DELETE'))
}

export async function undoBatch(batchId: string): Promise<Tray> {
  return mapTray(await request(`/batches/${batchId}/undo`, 'No se pudo deshacer.', 'POST'))
}

// ---------- Ajustes y respuestas recordadas ----------
export async function getImportOptions(): Promise<ImportOptions> {
  const wire = await request('/settings', 'No se pudieron cargar las opciones.')
  return { sinceDate: wire.since_date, matchDays: wire.match_days, skipGroups: wire.skip_groups }
}

export async function saveImportOptions(options: ImportOptions): Promise<Tray> {
  const body = { since_date: options.sinceDate, match_days: options.matchDays, skip_groups: options.skipGroups }
  return mapTray(await request('/settings', 'No se pudieron guardar las opciones.', 'PUT', body))
}

export async function listImportRules(): Promise<ImportRule[]> {
  const wire = await request('/rules', 'No se pudieron cargar las respuestas guardadas.')
  return wire.map((rule: Wire) => ({ ...rule, walletId: rule.wallet_id }))
}

export async function deleteImportRule(ruleId: string): Promise<void> {
  await request(`/rules/${ruleId}`, 'No se pudo olvidar esa respuesta.', 'DELETE')
}

// ---------- Pide tu banco ----------
function mapBankRequest(wire: Wire): BankRequest {
  return { id: wire.id, bankName: wire.bank_name, status: wire.status, others: wire.others }
}

export async function listBankRequests(): Promise<BankRequest[]> {
  const wire = await request('/bank-requests', 'No se pudieron cargar tus pedidos.')
  return wire.map(mapBankRequest)
}

export async function requestBank(input: BankRequestInput): Promise<BankRequest> {
  const body = { bank: input.bank, country: input.country, file_format: input.fileFormat, note: input.note || null }
  return mapBankRequest(await request('/bank-requests', 'No se pudo enviar tu pedido.', 'POST', body))
}
