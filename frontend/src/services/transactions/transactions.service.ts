// Servicio fetch-based del dominio transactions (mismo patron que
// services/auth/auth.service.ts y services/wallets/wallets.service.ts): ver
// berry/backend/app/schemas/transactions/transaction_schemas.py para la
// forma exacta del backend. Cubre el ledger manual (create/list/delete) y la
// revision de drafts (voz/OCR - la captura en si todavia no existe, pero el
// endpoint de listado/confirmacion/descarte ya esta construido).
import { useAuthStore } from '../../stores/auth.store'
import type {
  ConfirmDraftParams,
  ConfirmDraftTransferParams,
  CreateTransactionParams,
  Draft,
  DraftInput,
  DraftUpdateParams,
  ListTransactionsParams,
  Transaction,
  TransactionType,
  UpdateTransactionParams,
} from './interfaces/transactions.interface'

// "amount"/"parsed_amount" son Decimal de Pydantic (number o string segun
// serializacion) - se normalizan a number solo para mostrar, igual criterio
// que wallets.service.ts.
interface TransactionWire {
  id: string
  wallet_id: string
  type: string
  amount: number | string
  currency?: string | null
  reference_amount_usd: number | string | null
  reference_rate?: number | string | null
  category: string
  description: string | null
  occurred_at: string
  source: string
  transfer_id: string | null
  created_at: string
}

interface DraftWire {
  id: string
  source: string
  raw_input: string | null
  parsed_amount: number | string | null
  parsed_currency: string | null
  parsed_category: string | null
  parsed_description: string | null
  suggested_wallet_id: string | null
  txn_type: string | null
  occurred_at: string | null
  fee: number | string | null
  reference: string | null
  status: string
  created_at: string
}

export class TransactionsApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'TransactionsApiError'
    this.status = status
  }
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? ''

function mapTransaction(wire: TransactionWire): Transaction {
  return {
    id: wire.id,
    walletId: wire.wallet_id,
    type: wire.type as TransactionType,
    amount: Number(wire.amount),
    currency: wire.currency ?? null,
    referenceAmountUsd: wire.reference_amount_usd === null ? null : Number(wire.reference_amount_usd),
    referenceRate: wire.reference_rate == null ? null : Number(wire.reference_rate),
    category: wire.category,
    description: wire.description,
    occurredAt: wire.occurred_at,
    source: wire.source,
    transferId: wire.transfer_id,
    createdAt: wire.created_at,
  }
}

function mapDraft(wire: DraftWire): Draft {
  return {
    id: wire.id,
    source: wire.source,
    rawInput: wire.raw_input,
    parsedAmount: wire.parsed_amount === null ? null : Number(wire.parsed_amount),
    parsedCurrency: wire.parsed_currency,
    parsedCategory: wire.parsed_category,
    parsedDescription: wire.parsed_description,
    suggestedWalletId: wire.suggested_wallet_id,
    txnType: (wire.txn_type as TransactionType | null) ?? null,
    occurredAt: wire.occurred_at ?? null,
    fee: wire.fee == null ? null : Number(wire.fee),
    reference: wire.reference ?? null,
    status: wire.status,
    createdAt: wire.created_at,
  }
}

async function parseErrorMessage(response: Response, fallback: string): Promise<string> {
  const body = await response.json().catch(() => null)
  return body?.detail ?? fallback
}

function authHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const token = useAuthStore().token
  return { ...extra, Authorization: `Bearer ${token}` }
}

export async function createTransaction(params: CreateTransactionParams): Promise<Transaction> {
  const payload: Record<string, unknown> = {
    wallet_id: params.walletId,
    type: params.type,
    amount: params.amount,
    category: params.category,
  }
  if (params.description !== undefined) payload.description = params.description
  if (params.occurredAt !== undefined) payload.occurred_at = params.occurredAt
  if (params.source !== undefined) payload.source = params.source
  if (params.importKey !== undefined) payload.import_key = params.importKey
  if (params.externalReference !== undefined) payload.external_reference = params.externalReference

  const response = await fetch(`${API_BASE_URL}/api/transactions`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    throw new TransactionsApiError(
      await parseErrorMessage(response, 'No se pudo registrar el movimiento.'),
      response.status,
    )
  }

  return mapTransaction((await response.json()) as TransactionWire)
}

// Pedido explicito del usuario: "se debe poder editar los movimientos... montos,
// fecha de pago, description, wallet_id, category todo lo necesario". A diferencia de
// createTransaction, manda TODOS los campos siempre (no un PATCH parcial) - el form de
// edicion (ver TransactionForm.vue) siempre arranca con los valores actuales ya
// cargados, asi que no hay ambiguedad entre "no se mando" y "se quiso vaciar".
export async function updateTransaction(transactionId: string, params: UpdateTransactionParams): Promise<Transaction> {
  const payload = {
    wallet_id: params.walletId,
    type: params.type,
    amount: params.amount,
    category: params.category,
    description: params.description ?? null,
    occurred_at: params.occurredAt,
  }

  const response = await fetch(`${API_BASE_URL}/api/transactions/${transactionId}`, {
    method: 'PATCH',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    throw new TransactionsApiError(
      await parseErrorMessage(response, 'No se pudo editar el movimiento.'),
      response.status,
    )
  }

  return mapTransaction((await response.json()) as TransactionWire)
}

export async function listTransactions(params: ListTransactionsParams = {}): Promise<Transaction[]> {
  const query = new URLSearchParams()
  if (params.walletId) query.set('wallet_id', params.walletId)
  if (params.category) query.set('category', params.category)
  if (params.dateFrom) query.set('date_from', params.dateFrom)
  if (params.dateTo) query.set('date_to', params.dateTo)
  const queryString = query.toString()

  const response = await fetch(`${API_BASE_URL}/api/transactions${queryString ? `?${queryString}` : ''}`, {
    headers: authHeaders(),
  })

  if (!response.ok) {
    throw new TransactionsApiError(
      await parseErrorMessage(response, 'No se pudieron obtener los movimientos.'),
      response.status,
    )
  }

  const wires = (await response.json()) as TransactionWire[]
  return wires.map(mapTransaction)
}

export async function deleteTransaction(transactionId: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/transactions/${transactionId}`, {
    method: 'DELETE',
    headers: authHeaders(),
  })

  if (!response.ok) {
    throw new TransactionsApiError(
      await parseErrorMessage(response, 'No se pudo eliminar el movimiento.'),
      response.status,
    )
  }
}

export async function listDrafts(status = 'pending'): Promise<Draft[]> {
  const response = await fetch(`${API_BASE_URL}/api/transactions/drafts?status=${encodeURIComponent(status)}`, {
    headers: authHeaders(),
  })

  if (!response.ok) {
    throw new TransactionsApiError(
      await parseErrorMessage(response, 'No se pudieron obtener los borradores.'),
      response.status,
    )
  }

  const wires = (await response.json()) as DraftWire[]
  return wires.map(mapDraft)
}

export async function confirmDraft(draftId: string, params: ConfirmDraftParams): Promise<Transaction> {
  const payload: Record<string, unknown> = {
    wallet_id: params.walletId,
    type: params.type,
    final_amount: params.finalAmount,
    final_category: params.finalCategory,
  }
  if (params.finalDescription !== undefined) payload.final_description = params.finalDescription
  if (params.occurredAt !== undefined) payload.occurred_at = params.occurredAt
  if (params.fee !== undefined) payload.fee = params.fee

  const response = await fetch(`${API_BASE_URL}/api/transactions/drafts/${draftId}/confirm`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    throw new TransactionsApiError(
      await parseErrorMessage(response, 'No se pudo confirmar el borrador.'),
      response.status,
    )
  }

  return mapTransaction((await response.json()) as TransactionWire)
}

export async function discardDraft(draftId: string): Promise<Draft> {
  const response = await fetch(`${API_BASE_URL}/api/transactions/drafts/${draftId}/discard`, {
    method: 'POST',
    headers: authHeaders(),
  })

  if (!response.ok) {
    throw new TransactionsApiError(
      await parseErrorMessage(response, 'No se pudo descartar el borrador.'),
      response.status,
    )
  }

  return mapDraft((await response.json()) as DraftWire)
}

// Registro desde una captura con varios movimientos: el backend los crea todos o ninguno.
export async function createTransactionsBulk(items: CreateTransactionParams[]): Promise<Transaction[]> {
  const payload = {
    items: items.map((item) => ({
      wallet_id: item.walletId,
      type: item.type,
      amount: item.amount,
      category: item.category,
      description: item.description,
      occurred_at: item.occurredAt,
      source: item.source ?? 'screenshot',
      import_key: item.importKey,
      external_reference: item.externalReference,
    })),
  }

  const response = await fetch(`${API_BASE_URL}/api/transactions/bulk`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    throw new TransactionsApiError(
      await parseErrorMessage(response, 'No se pudieron registrar los movimientos.'),
      response.status,
    )
  }

  return ((await response.json()) as TransactionWire[]).map(mapTransaction)
}

function draftPayload(params: Partial<DraftInput>): Record<string, unknown> {
  const payload: Record<string, unknown> = {}
  if (params.parsedAmount !== undefined) payload.parsed_amount = params.parsedAmount
  if (params.parsedCurrency !== undefined) payload.parsed_currency = params.parsedCurrency
  if (params.parsedCategory !== undefined) payload.parsed_category = params.parsedCategory
  if (params.parsedDescription !== undefined) payload.parsed_description = params.parsedDescription
  if (params.suggestedWalletId !== undefined) payload.suggested_wallet_id = params.suggestedWalletId
  if (params.txnType !== undefined) payload.txn_type = params.txnType
  if (params.occurredAt !== undefined) payload.occurred_at = params.occurredAt
  if (params.fee !== undefined) payload.fee = params.fee
  if (params.reference !== undefined) payload.reference = params.reference
  return payload
}

// Pendientes del registro desde capturas: movimientos que el usuario no quiso (o no pudo)
// cerrar todavia, guardados en el servidor para completarlos despues.
export async function createDraftsBulk(items: DraftInput[]): Promise<Draft[]> {
  const response = await fetch(`${API_BASE_URL}/api/transactions/drafts/bulk`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ items: items.map((item) => ({ source: 'screenshot', ...draftPayload(item) })) }),
  })

  if (!response.ok) {
    throw new TransactionsApiError(
      await parseErrorMessage(response, 'No se pudieron guardar los pendientes.'),
      response.status,
    )
  }

  return ((await response.json()) as DraftWire[]).map(mapDraft)
}

export async function updateDraft(draftId: string, params: DraftUpdateParams): Promise<Draft> {
  const response = await fetch(`${API_BASE_URL}/api/transactions/drafts/${draftId}`, {
    method: 'PATCH',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(draftPayload(params)),
  })

  if (!response.ok) {
    throw new TransactionsApiError(
      await parseErrorMessage(response, 'No se pudo editar el pendiente.'),
      response.status,
    )
  }

  return mapDraft((await response.json()) as DraftWire)
}

export async function confirmDraftAsTransfer(draftId: string, params: ConfirmDraftTransferParams): Promise<Draft> {
  const payload: Record<string, unknown> = {
    from_wallet_id: params.fromWalletId,
    sent_amount: params.sentAmount,
  }
  if (params.toWalletId !== undefined) payload.to_wallet_id = params.toWalletId
  if (params.fee !== undefined) payload.fee = params.fee
  if (params.occurredAt !== undefined) payload.occurred_at = params.occurredAt

  const response = await fetch(`${API_BASE_URL}/api/transactions/drafts/${draftId}/confirm-transfer`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    throw new TransactionsApiError(
      await parseErrorMessage(response, 'No se pudo completar la transferencia.'),
      response.status,
    )
  }

  return mapDraft((await response.json()) as DraftWire)
}

export interface ReferencedMovement {
  id: string
  reference: string
  type: 'income' | 'expense'
  amount: number
}

// Ids de los movimientos cuyo numero de operacion y monto ya estan registrados. Es una ayuda:
// sin conexion no marca nada.
export async function checkSameReference(movements: ReferencedMovement[]): Promise<Set<string>> {
  if (movements.length === 0) return new Set()
  try {
    const response = await fetch(`${API_BASE_URL}/api/transactions/duplicates`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ keys: [], movements }),
    })
    if (!response.ok) return new Set()
    const body = (await response.json()) as { same_reference?: string[] }
    return new Set(body.same_reference ?? [])
  } catch {
    return new Set()
  }
}

// De los identificadores (hash) de movimientos importados, cuales ya estan registrados. En las
// capturas es una ayuda opcional: si la consulta falla, el registro sigue sin avisar de
// duplicados. Con `strict` (importar un archivo, donde la lista decide que se importa) la falla
// se lanza con su estado, para no presentar todo como nuevo ni perder un 429 que se reintenta.
export async function checkDuplicates(keys: string[], options: { strict?: boolean } = {}): Promise<Set<string>> {
  if (keys.length === 0) return new Set()
  try {
    const response = await fetch(`${API_BASE_URL}/api/transactions/duplicates`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ keys }),
    })
    if (!response.ok) {
      if (!options.strict) return new Set()
      throw new TransactionsApiError(
        await parseErrorMessage(response, 'No se pudo comprobar qué filas ya estaban registradas.'),
        response.status,
      )
    }
    const body = (await response.json()) as { duplicates: string[] }
    return new Set(body.duplicates)
  } catch (err) {
    if (!options.strict) return new Set()
    if (err instanceof TransactionsApiError) throw err
    throw new TransactionsApiError('No se pudo comprobar qué filas ya estaban registradas: revisa tu conexión.', 0)
  }
}
