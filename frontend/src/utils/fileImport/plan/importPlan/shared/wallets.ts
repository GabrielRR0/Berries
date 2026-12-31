// Que billeteras hacen falta y cuales se sugieren.

// ---------- Importaciones ----------
import type { Wallet } from '../../../../../services/wallets/interfaces/wallets.interface'
import { pickWallet } from '../../../../screenshotScan/pickWallet'
import { normalizeForMatch } from '../../../../screenshotScan/textLines'
import type { ImportRow, ParsedImport } from '../../../shared/types'
import type { ImportGroupId } from '../../../shared/types'
import { NO_CURRENCY } from './constants'
import type { P2pWallets, WalletChoice } from '../../shared/types'

// ---------- Funciones ----------
export const walletLabel = (currency: string) => (currency === NO_CURRENCY ? 'las filas sin moneda' : currency)

export function walletByName(wallets: Wallet[], name: string | null): Wallet | null {
  if (!name) return null
  const wanted = normalizeForMatch(name).trim()
  const matches = wallets.filter((wallet) => normalizeForMatch(wallet.name).trim() === wanted)
  return matches.length === 1 ? matches[0]! : null
}

function currenciesOfRow(row: ImportRow, wallets: Wallet[]): (string | null)[] {
  if (row.kind === 'transfer') return [row.fromCurrency, row.toCurrency]
  return walletByName(wallets, row.walletName) ? [] : [row.currency ?? NO_CURRENCY]
}

// Monedas para las que el usuario tiene que elegir billetera (las de las filas que se importan).
export function currenciesInUse(parsed: ParsedImport, wallets: Wallet[], excluded: ReadonlySet<ImportGroupId> = new Set()): string[] {
  const keys = new Set<string>()
  for (const row of parsed.rows) {
    if (row.skipReason || excluded.has(row.group)) continue
    for (const currency of currenciesOfRow(row, wallets)) if (currency) keys.add(currency)
  }
  // USDT primero (es la billetera de Binance), luego el resto en orden alfabetico.
  return [...keys].sort((a, b) => (a === 'USDT' ? -1 : b === 'USDT' ? 1 : a.localeCompare(b)))
}

function suggestedWallet(currency: string, wallets: Wallet[], hints: string[]): string {
  if (currency === NO_CURRENCY) return wallets.length === 1 ? wallets[0]!.id : ''
  return pickWallet(wallets, currency, currency === 'USDT' ? ['binance'] : hints)
}

// Billetera sugerida por moneda: la unica de esa moneda (USDT prefiere una que diga "Binance").
export function defaultWalletChoice(currencies: string[], wallets: Wallet[], current: WalletChoice, hints: string[] = []): WalletChoice {
  const stillValid = (currency: string, id: string) =>
    wallets.some((wallet) => wallet.id === id && (currency === NO_CURRENCY || wallet.currency === currency))
  const choice: WalletChoice = {}
  for (const currency of currencies) {
    const kept = current[currency]
    choice[currency] = kept && stillValid(currency, kept) ? kept : suggestedWallet(currency, wallets, hints)
  }
  return choice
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
