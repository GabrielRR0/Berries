// De las filas leidas a las filas que van a la bandeja del servidor. El cruce entre cuentas lo
// hace el servidor: aqui solo se ponen las billeteras y montos que ya se saben.

// ---------- Importaciones ----------
import type { TrayRowInput } from '../../../services/imports/interfaces/imports.interface'
import type { Wallet } from '../../../services/wallets/interfaces/wallets.interface'
import { importDetail, importFingerprint, importSource, NO_CURRENCY, planImport } from '../plan/importPlan'
import type { P2pWallets, PlannedRow, WalletChoice } from '../plan/shared/types'
import { MAX_IMPORT_AMOUNT } from '../shared/limits'
import type { ImportRow, ParsedImport } from '../shared/types'

// ---------- Interfaces y tipos ----------
export interface RowKeys {
  key: string
  alternates: string[]
}

export interface TrayRowsInput {
  parsed: ParsedImport
  wallets: Wallet[]
  choice: WalletChoice
  p2pWallets: P2pWallets
  // id de fila -> huellas ya calculadas (hash).
  keys: ReadonlyMap<string, RowKeys>
}

type Sides = Pick<TrayRowInput, 'walletId' | 'counterWalletId' | 'amount' | 'counterAmount' | 'fee' | 'category' | 'detail'>

// ---------- Funciones ----------
// El texto del que sale la huella. Una fila sin datos propios usa su posicion en el archivo.
export function rowFingerprints(row: ImportRow, parsed: ParsedImport): string[] {
  const own = importFingerprint(row, parsed.profile)
  const fallback = ['row', parsed.profile, row.occurredAt, row.amount, row.label, row.line].join('|')
  return [own ?? fallback, ...(row.alternateFingerprints ?? [])]
}

// Lo que ya tiene todo para registrarse.
function fromOperation(entry: PlannedRow): Sides | null {
  const operation = entry.operation
  if (!operation) return null
  if (operation.type === 'transfer') {
    const { fromWalletId, toWalletId, amount, convertedAmount, fee, note } = operation.params
    return {
      walletId: fromWalletId,
      counterWalletId: toWalletId,
      amount,
      counterAmount: convertedAmount ?? null,
      fee: fee ?? 0,
      category: 'Transferencia',
      detail: note ?? '',
    }
  }
  const { walletId, amount, category, description } = operation.params
  return { walletId, counterWalletId: null, amount, counterAmount: null, fee: 0, category, detail: description ?? '' }
}

// Lo que le falta una billetera o un monto: va igual, y la bandeja lo pregunta.
function incomplete(row: ImportRow, input: TrayRowsInput): Sides {
  const { choice, p2pWallets, parsed } = input
  const base = { fee: row.fee, category: row.category, detail: importDetail(row.detail, importSource(parsed)) }
  const chosen = (currency: string | null) => (currency ? choice[currency] : '') || null
  if (row.kind !== 'transfer') {
    return { ...base, walletId: chosen(row.currency ?? NO_CURRENCY), counterWalletId: null, amount: row.amount, counterAmount: null }
  }
  if (row.p2pSide === 'sell') {
    return { ...base, walletId: chosen(row.fromCurrency), counterWalletId: p2pWallets.sellTo || null, amount: row.amount, counterAmount: null }
  }
  if (row.p2pSide === 'buy') {
    return { ...base, walletId: p2pWallets.buyFrom || null, counterWalletId: chosen(row.toCurrency), amount: null, counterAmount: row.amount }
  }
  const ids = { walletId: chosen(row.fromCurrency), counterWalletId: chosen(row.toCurrency) }
  return { ...base, ...ids, amount: row.amount, counterAmount: row.convertedAmount }
}

// Lo que no tiene sentido enviar: repetido dentro del archivo, anulado o ilegible.
function discarded(entry: PlannedRow): boolean {
  const { row, duplicate } = entry
  const tooLarge = [row.amount, row.fee, row.convertedAmount ?? 0].some((value) => value > MAX_IMPORT_AMOUNT)
  return duplicate || tooLarge || !!row.skipReason || !row.occurredAt || row.group === 'internal'
}

function sidesOf(entry: PlannedRow, input: TrayRowsInput): Sides {
  const sides = fromOperation(entry) ?? incomplete(entry.row, input)
  // Una transferencia sin terminar no trae categoria, y el servidor exige una.
  return { ...sides, category: sides.category.slice(0, 80) || 'Transferencia' }
}

function trayRow(entry: PlannedRow, input: TrayRowsInput): TrayRowInput[] {
  const { row } = entry
  const keys = input.keys.get(row.id)
  if (discarded(entry) || !keys) return []
  return [
    {
      ...sidesOf(entry, input),
      line: row.line,
      kind: row.kind,
      group: row.group,
      occurredAt: row.occurredAt!,
      occurredOn: row.occurredOn ?? row.occurredAt!.slice(0, 10),
      label: row.label.slice(0, 200) || 'Movimiento',
      reference: row.reference?.slice(0, 80) || null,
      importKey: keys.key,
      alternateKeys: keys.alternates.slice(0, 5),
    },
  ]
}

export function buildTrayRows(input: TrayRowsInput): TrayRowInput[] {
  const planned = planImport({
    ...input,
    importKeys: new Map([...input.keys].map(([id, keys]) => [id, keys.key])),
    // Lo ya registrado lo descarta el servidor.
    registeredRowIds: new Set(),
  })
  return planned.flatMap((entry) => trayRow(entry, input))
}
