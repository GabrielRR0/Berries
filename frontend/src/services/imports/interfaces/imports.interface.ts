// Formas de la bandeja de importaciones (ver backend/app/modules/imports).

// ---------- Lo que se envia ----------
export interface TrayRowInput {
  line: number
  kind: 'income' | 'expense' | 'transfer'
  group: string
  walletId: string | null
  counterWalletId: string | null
  // Transferencia: lo que sale y lo que llega; null = el archivo no lo trae.
  amount: number | null
  counterAmount: number | null
  fee: number
  occurredAt: string
  occurredOn: string
  label: string
  detail: string
  category: string
  reference: string | null
  importKey: string
  alternateKeys: string[]
}

export type AnswerAction = 'keep' | 'complete' | 'ignore' | 'income' | 'expense' | 'transfer' | 'later'

export interface AnswerParams {
  ids: string[]
  action: AnswerAction
  walletId?: string
  amount?: number
  remember?: boolean
}

// ---------- Lo que llega ----------
export type ItemStatus = 'ready' | 'needs_info' | 'possible_duplicate' | 'matched' | 'registered' | 'discarded' | 'confirmed'

export interface TrayItem {
  id: string
  batchId: string
  source: string
  line: number
  group: string
  originalKind: string
  kind: 'income' | 'expense' | 'transfer'
  status: ItemStatus
  reason: string | null
  matchedItemId: string | null
  walletId: string | null
  counterWalletId: string | null
  amount: number | null
  counterAmount: number | null
  fee: number
  occurredOn: string
  label: string
  answered: boolean
  questionKey: string
}

export interface TrayBatch {
  id: string
  source: string
  createdAt: string
  pending: number
  confirmed: number
}

export interface Tray {
  items: TrayItem[]
  batches: TrayBatch[]
}

export interface BatchResult {
  added: number
  alreadyKnown: number
  tray: Tray
}

export interface ConfirmResult {
  confirmed: number
  remaining: number
  tray: Tray
}

// ---------- Ajustes, respuestas recordadas y pedidos de banco ----------
export type SkippableGroup = 'interest' | 'binance_pay' | 'card' | 'bank_fee'

export interface ImportOptions {
  // null = todo lo que traiga el archivo.
  sinceDate: string | null
  matchDays: number
  skipGroups: SkippableGroup[]
}

export interface ImportRule {
  id: string
  source: string
  kind: string
  pattern: string
  action: string
  walletId: string | null
}

export type BankFileFormat = 'pdf' | 'excel' | 'csv' | 'unknown'

export interface BankRequestInput {
  bank: string
  country: string
  fileFormat: BankFileFormat
  note?: string
}

export interface BankRequest {
  id: string
  bankName: string
  status: 'received' | 'in_progress' | 'available'
  others: number
}
