import type { CreateTransactionParams } from '../../services/transactions/interfaces/transactions.interface'
import type { TransferParams, Wallet } from '../../services/wallets/interfaces/wallets.interface'
import { formatCurrency } from '../formatters/formatCurrency'
import { pickWallet } from '../screenshotScan/pickWallet'
import { normalizeForMatch } from '../screenshotScan/textLines'
import type { ImportProfileId, ImportRow, ParsedImport } from './types'
import { excludedReason } from './importGroups'
import { MAX_IMPORT_AMOUNT } from './limits'
import type { ImportGroupId } from './importGroups'

// De las filas leidas a lo que se registra: que billetera usa cada una, cuales se saltan y
// por que, y la llamada al backend de las que si se importan.

// Clave de la eleccion de billetera para las filas sin moneda (planilla sin columna Moneda).
export const NO_CURRENCY = '*'
// El backend admite hasta 1000 caracteres de nota en una transferencia.
export const MAX_DETAIL_LENGTH = 1000
export const IMPORT_SOURCE = 'import'

export type WalletChoice = Record<string, string>

// Huella de la fila para no importarla dos veces. Una orden P2P usa la MISMA huella que el
// registro desde capturas (ver screenshotScan/rowFingerprint.ts): una orden ya registrada desde
// una captura tambien se detecta al importar el archivo, y al reves.
function isOrderNumber(reference: string | null): reference is string {
  return reference !== null && /^\d{10,}$/.test(reference)
}

export function importFingerprint(row: ImportRow, profile: ImportProfileId): string | null {
  if (profile === 'binance_c2c') return isOrderNumber(row.reference) ? `p2p|${row.reference}` : null
  if (profile === 'binance_ledger') {
    // La orden P2P del estado de cuenta es la misma del historial de ordenes: misma huella.
    if (isOrderNumber(row.reference)) return `p2p|${row.reference}`
    if (!row.stamp) return null
    return ['bledger', row.currency ?? '', row.kind, String(row.amount), row.stamp, normalizeForMatch(row.label)].join('|')
  }
  if (row.reference) return `file|ref|${row.currency ?? ''}|${row.reference}|${row.kind}`
  if (!row.occurredOn) return null
  return [
    'file',
    normalizeForMatch(row.walletName ?? row.currency ?? ''),
    row.kind,
    row.amount.toFixed(2),
    row.occurredOn,
    row.time ?? '',
    normalizeForMatch(row.label).replace(/\s+/g, ' ').trim(),
  ].join('|')
}

// Texto del detalle: las columnas sin campo propio y, al final, que vino de una importacion.
export function importDetail(detail: string, fileName: string): string {
  const suffix = `Importado desde archivo ${fileName}`.slice(0, 200)
  const room = MAX_DETAIL_LENGTH - suffix.length - 3
  const body = detail.length > room ? `${detail.slice(0, room - 1)}…` : detail
  return body ? `${body} · ${suffix}` : suffix
}

function walletByName(wallets: Wallet[], name: string | null): Wallet | null {
  if (!name) return null
  const wanted = normalizeForMatch(name).trim()
  const matches = wallets.filter((wallet) => normalizeForMatch(wallet.name).trim() === wanted)
  return matches.length === 1 ? matches[0]! : null
}

// Monedas para las que el usuario tiene que elegir billetera (las de las filas que se importan).
export function currenciesInUse(parsed: ParsedImport, wallets: Wallet[], excluded: ReadonlySet<ImportGroupId> = new Set()): string[] {
  const keys = new Set<string>()
  for (const row of parsed.rows) {
    if (row.skipReason || excluded.has(row.group)) continue
    if (row.kind === 'transfer') {
      if (row.fromCurrency) keys.add(row.fromCurrency)
      if (row.toCurrency) keys.add(row.toCurrency)
    } else if (!walletByName(wallets, row.walletName)) keys.add(row.currency ?? NO_CURRENCY)
  }
  // USDT primero (es la billetera de Binance), luego el resto en orden alfabetico.
  return [...keys].sort((a, b) => (a === 'USDT' ? -1 : b === 'USDT' ? 1 : a.localeCompare(b)))
}

// Billetera sugerida por moneda: la unica de esa moneda (USDT prefiere una que diga "Binance").
export function defaultWalletChoice(currencies: string[], wallets: Wallet[], current: WalletChoice): WalletChoice {
  const choice: WalletChoice = {}
  for (const currency of currencies) {
    const kept = current[currency]
    const stillValid = kept && wallets.some((wallet) => wallet.id === kept && (currency === NO_CURRENCY || wallet.currency === currency))
    if (stillValid) choice[currency] = kept
    else if (currency === NO_CURRENCY) choice[currency] = wallets.length === 1 ? wallets[0]!.id : ''
    else choice[currency] = pickWallet(wallets, currency, currency === 'USDT' ? ['binance'] : [])
  }
  return choice
}

// Billeteras del otro lado de una orden P2P que no dice la moneda local (estado de cuenta):
// a donde llega el dinero al vender USDT y de donde sale al comprar.
export interface P2pWallets {
  sellTo: string
  buyFrom: string
}

// Ventas P2P -> la billetera de bolivares; compras -> la de dolares que se llame Zinli (o la unica
// en dolares). Lo que el usuario ya eligio (y sigue existiendo) se respeta.
export function defaultP2pWallets(wallets: Wallet[], current: Partial<P2pWallets>): P2pWallets {
  const valid = (id: string | undefined) => (id && wallets.some((wallet) => wallet.id === id) ? id : '')
  return {
    sellTo: valid(current.sellTo) || pickWallet(wallets, 'VEF'),
    buyFrom: valid(current.buyFrom) || pickWallet(wallets, 'USD', ['zinli']),
  }
}

// Que lados de orden P2P sin moneda local trae el archivo (para mostrar solo esa configuracion).
export function p2pSidesInUse(parsed: ParsedImport, excluded: ReadonlySet<ImportGroupId> = new Set()): { sell: boolean; buy: boolean } {
  const rows = parsed.rows.filter((row) => row.p2pSide && !row.skipReason && !excluded.has(row.group))
  return { sell: rows.some((row) => row.p2pSide === 'sell'), buy: rows.some((row) => row.p2pSide === 'buy') }
}

// Campo para escribir el monto del otro lado de una orden P2P (el estado de cuenta no lo trae).
export interface AmountInput {
  currency: string
  // "llegaron" (venta) o "salieron" (compra), para la etiqueta.
  verb: string
  value: number | null
}

// Lo que movio una transferencia, en las monedas de sus billeteras (para el resumen).
export interface PlannedFlow {
  from: string
  to: string
  sent: number
  received: number
  fee: number
}

export type PlannedOperation =
  | { type: 'transfer'; params: TransferParams }
  | { type: 'movement'; params: CreateTransactionParams }

export interface PlannedRow {
  row: ImportRow
  // null = se importa.
  skipReason: string | null
  // El saldo proyectado no alcanza: se intenta igual.
  warning: string | null
  // Algo que el archivo pide revisar (ej. una operacion no reconocida); tampoco impide importar.
  notice: string | null
  // true si la salta porque ya estaba registrada o repetida (para el resumen).
  duplicate: boolean
  // Orden P2P del estado de cuenta: el monto del otro lado, que escribe el usuario.
  amountInput: AmountInput | null
  flow: PlannedFlow | null
  operation: PlannedOperation | null
}

export interface PlanInput {
  parsed: ParsedImport
  wallets: Wallet[]
  choice: WalletChoice
  fileName: string
  // id de fila -> huella (hash) con la que se registra.
  importKeys: ReadonlyMap<string, string>
  // Filas cuya huella ya existe en Berry.
  registeredRowIds: ReadonlySet<string>
  p2pWallets?: P2pWallets
  // id de fila -> monto escrito a mano del otro lado de una orden P2P.
  manualAmounts?: ReadonlyMap<string, number>
  // Tipos de movimiento desactivados en "Qué importar".
  excluded?: ReadonlySet<ImportGroupId>
}

function walletLabel(currency: string): string {
  return currency === NO_CURRENCY ? 'las filas sin moneda' : currency
}

// Orden cronologico: las transferencias se registran de a una y cada una valida el saldo que
// dejaron las anteriores (como paso en la realidad).
export function planImport(input: PlanInput): PlannedRow[] {
  const { parsed, wallets, choice, fileName, importKeys, registeredRowIds } = input
  const p2pWallets = input.p2pWallets ?? { sellTo: '', buyFrom: '' }
  const manualAmounts = input.manualAmounts ?? new Map<string, number>()
  const excluded = input.excluded ?? new Set<ImportGroupId>()
  const sorted = [...parsed.rows].sort((a, b) => (a.occurredAt ?? '').localeCompare(b.occurredAt ?? '') || a.line - b.line)
  const balances = new Map(wallets.map((wallet) => [wallet.id, wallet.balance]))
  const walletById = new Map(wallets.map((wallet) => [wallet.id, wallet]))
  const firstLineByReference = new Map<string, number>()
  // La primera aparicion de un numero de orden es la que vale, en el orden del archivo.
  for (const row of [...parsed.rows].sort((a, b) => a.line - b.line)) {
    if (row.reference && !firstLineByReference.has(row.reference)) firstLineByReference.set(row.reference, row.line)
  }

  return sorted.map((row): PlannedRow => {
    const skip = (reason: string, duplicate = false): PlannedRow => ({
      row,
      skipReason: reason,
      warning: null,
      notice: null,
      duplicate,
      operation: null,
      amountInput: null,
      flow: null,
    })

    // Primero lo repetido y lo ya registrado: una orden P2P del estado de cuenta que ya se importo
    // debe decir eso, no que le falta el historial de ordenes.
    const firstLine = row.reference ? firstLineByReference.get(row.reference) : undefined
    if (firstLine !== undefined && firstLine !== row.line) {
      const what = isOrderNumber(row.reference) && parsed.profile !== 'generic' ? 'número de orden' : 'número de referencia'
      return skip(`El ${what} ${row.reference} se repite: ya viene en la fila ${firstLine} del archivo.`, true)
    }
    if (registeredRowIds.has(row.id)) {
      return skip(
        isOrderNumber(row.reference) && parsed.profile !== 'generic'
          ? 'La orden ya estaba registrada en Berry (importada antes o desde una captura).'
          : 'Ya estaba registrado en Berry (se importó antes).',
        true,
      )
    }
    if (row.skipReason) return skip(row.skipReason)
    if (excluded.has(row.group)) return skip(excludedReason(row.group))
    if ([row.amount, row.fee, row.convertedAmount ?? 0, manualAmounts.get(row.id) ?? 0].some((value) => value > MAX_IMPORT_AMOUNT)) {
      return skip('El monto es demasiado grande para ser real: revisa esta fila en el archivo.')
    }

    const detail = importDetail(row.detail, fileName)
    const importKey = importKeys.get(row.id)

    if (row.kind === 'transfer') {
      const otherSide = (side: 'sell' | 'buy') => (side === 'sell' ? p2pWallets.sellTo : p2pWallets.buyFrom)
      const fromWalletId =
        row.p2pSide === 'buy' ? otherSide('buy') : row.fromCurrency ? (choice[row.fromCurrency] ?? '') : ''
      const toWalletId = row.p2pSide === 'sell' ? otherSide('sell') : row.toCurrency ? (choice[row.toCurrency] ?? '') : ''
      if (!fromWalletId) {
        return skip(
          row.p2pSide === 'buy'
            ? 'Falta elegir de qué billetera sale el dinero de las compras P2P.'
            : `Falta elegir la billetera en ${walletLabel(row.fromCurrency ?? '?')}.`,
        )
      }
      if (!toWalletId) {
        return skip(
          row.p2pSide === 'sell'
            ? 'Falta elegir a qué billetera llega el dinero de las ventas P2P.'
            : `Falta elegir la billetera en ${walletLabel(row.toCurrency ?? '?')}.`,
        )
      }
      if (fromWalletId === toWalletId) return skip('Origen y destino son la misma billetera.')
      const from = walletById.get(fromWalletId)
      const to = walletById.get(toWalletId)

      // Orden P2P del estado de cuenta: el lado en USDT es `row.amount`; el otro lo escribe el
      // usuario (no se inventa una tasa). Si las dos billeteras son de la misma moneda no hace falta.
      let amount = row.amount
      let convertedAmount = row.convertedAmount
      let amountInput: AmountInput | null = null
      let manualNote = ''
      if (row.p2pSide) {
        const other = row.p2pSide === 'sell' ? to : from
        const needsInput = from && to && from.currency !== to.currency && other
        if (needsInput) {
          const typed = manualAmounts.get(row.id) ?? null
          amountInput = { currency: other.currency, verb: row.p2pSide === 'sell' ? 'llegaron' : 'salieron', value: typed }
          if (typed === null || !(typed > 0)) {
            return {
              ...skip(`Falta cuánto ${amountInput.verb} en ${other.currency}: escríbelo en esta fila (el estado de cuenta no lo trae).`),
              amountInput,
            }
          }
          manualNote = ` · Monto en ${other.currency} escrito al importar`
          if (row.p2pSide === 'sell') convertedAmount = typed
          else {
            amount = typed
            convertedAmount = row.amount
          }
        } else if (row.p2pSide === 'buy') {
          convertedAmount = row.amount
        }
      }

      const needed = amount + row.fee
      const available = balances.get(fromWalletId) ?? 0
      const warning =
        available + 1e-9 < needed && from
          ? `Saldo insuficiente: a esta altura ${from.name} tendría ${formatCurrency(available, from.currency)} y se necesitan ${formatCurrency(needed, from.currency)}.`
          : null
      if (!warning) {
        balances.set(fromWalletId, available - needed)
        balances.set(toWalletId, (balances.get(toWalletId) ?? 0) + (convertedAmount ?? amount))
      }
      return {
        row,
        skipReason: null,
        warning,
        notice: row.notice,
        duplicate: false,
        amountInput,
        flow:
          from && to
            ? { from: from.currency, to: to.currency, sent: amount, received: convertedAmount ?? amount, fee: row.fee }
            : null,
        operation: {
          type: 'transfer',
          params: {
            fromWalletId,
            toWalletId,
            amount,
            fee: row.fee > 0 ? row.fee : undefined,
            convertedAmount: convertedAmount ?? undefined,
            occurredAt: row.occurredAt!,
            importKey,
            note: manualNote ? importDetail(`${row.detail}${manualNote}`, fileName) : detail,
          },
        },
      }
    }

    const named = walletByName(wallets, row.walletName)
    const walletId = named?.id ?? choice[row.currency ?? NO_CURRENCY] ?? ''
    if (!walletId) return skip(`Falta elegir la billetera para ${walletLabel(row.currency ?? NO_CURRENCY)}.`)
    const delta = row.kind === 'income' ? row.amount : -row.amount
    balances.set(walletId, (balances.get(walletId) ?? 0) + delta)
    return {
      row,
      skipReason: null,
      warning: null,
      notice: row.notice,
      duplicate: false,
      amountInput: null,
      flow: null,
      operation: {
        type: 'movement',
        params: {
          walletId,
          type: row.kind === 'income' ? 'income' : 'expense',
          amount: row.amount,
          category: row.category,
          description: detail,
          occurredAt: row.occurredAt!,
          source: IMPORT_SOURCE,
          importKey,
        },
      },
    }
  })
}
