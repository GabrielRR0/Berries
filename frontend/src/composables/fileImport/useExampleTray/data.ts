// Una historia inventada: vendiste USDT, pagaste cosas y te llego dinero que el banco no explica.

// ---------- Importaciones ----------
import type { Tray, TrayItem } from '../../../services/imports/interfaces/imports.interface'
import type { Wallet } from '../../../services/wallets/interfaces/wallets.interface'

// ---------- Constantes ----------
function wallet(id: string, name: string, currency: string): Wallet {
  return { id, name, currency, balance: 0, createdAt: '2026-01-01T00:00:00Z' }
}

export const EXAMPLE_WALLETS: Wallet[] = [
  wallet('bank', 'Mi banco', 'VEF'),
  wallet('other', 'Mi otro banco', 'VEF'),
  wallet('binance', 'Binance', 'USDT'),
]

// ---------- Funciones ----------
function daysAgo(days: number): string {
  const date = new Date(Date.now() - days * 86_400_000)
  return date.toISOString().slice(0, 10)
}

function item(id: string, changes: Partial<TrayItem>): TrayItem {
  return {
    id, batchId: 'example', source: 'bdv_statement', line: 1, group: 'bank_expense', originalKind: 'expense', kind: 'expense',
    status: 'ready', reason: null, matchedItemId: null, walletId: 'bank', counterWalletId: null, amount: 0,
    counterAmount: null, fee: 0, occurredOn: daysAgo(3), label: '', answered: false, questionKey: id, ...changes,
  }
}

const INCOMING = { group: 'bank_income', originalKind: 'income', kind: 'income' as const, status: 'needs_info' as const }

export function exampleTray(): Tray {
  const sale = item('sale', {
    source: 'binance_c2c', group: 'p2p_orders', originalKind: 'transfer', kind: 'transfer', label: 'Venta de USDT',
    walletId: 'binance', counterWalletId: 'bank', amount: 20, counterAmount: 18000,
  })
  return {
    batches: [],
    items: [
      sale,
      item('sale-bank', { ...INCOMING, status: 'matched', matchedItemId: sale.id, label: 'Pago móvil recibido', amount: 18000 }),
      item('market', { label: 'Supermercado', amount: 2350 }),
      item('phone', { label: 'Recarga de teléfono', amount: 500, occurredOn: daysAgo(2) }),
      item('gift-1', { ...INCOMING, label: 'Pago móvil recibido', amount: 1500, questionKey: 'incoming' }),
      item('gift-2', { ...INCOMING, label: 'Pago móvil recibido', amount: 900, occurredOn: daysAgo(1), questionKey: 'incoming' }),
      item('again', { status: 'possible_duplicate', label: 'Farmacia', amount: 740 }),
    ],
  }
}
