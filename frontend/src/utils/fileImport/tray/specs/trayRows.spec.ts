import { describe, expect, it } from 'vitest'
import type { Wallet } from '../../../../services/wallets/interfaces/wallets.interface'
import type { ImportRow, ParsedImport } from '../../shared/types'
import { buildTrayRows, rowFingerprints } from '..'

function wallet(id: string, name: string, currency: string): Wallet {
  return { id, name, currency, balance: 0, createdAt: '2026-01-01T00:00:00Z' }
}
const WALLETS = [wallet('w-usdt', 'Binance', 'USDT'), wallet('w-ves', 'BDV', 'VEF')]

function row(changes: Partial<ImportRow>): ImportRow {
  return {
    id: 'r1', line: 2, kind: 'income', label: 'Pago recibido', occurredAt: '2026-11-05T16:00:00.000Z', occurredOn: '2026-11-05',
    time: null, stamp: null, amount: 1000, fee: 0, convertedAmount: null, fromCurrency: null, toCurrency: null, currency: 'VEF',
    category: 'Otros', walletName: null, reference: null, detail: '', skipReason: null, notice: null, p2pSide: null,
    group: 'bank_income', ...changes,
  }
}

function build(rows: ImportRow[], profile: ParsedImport['profile'] = 'bdv_statement') {
  const parsed: ParsedImport = { profile, title: 'Estado de cuenta', rows }
  return buildTrayRows({
    parsed,
    wallets: WALLETS,
    choice: { VEF: 'w-ves', USDT: 'w-usdt' },
    p2pWallets: { sellTo: 'w-ves', buyFrom: '' },
    keys: new Map(rows.map((item) => [item.id, { key: `key-${item.id}`, alternates: [] }])),
  })
}

describe('filas para la bandeja', () => {
  it('un abono del banco va a su billetera, aunque no se sepa de donde viene', () => {
    expect(build([row({})])[0]).toMatchObject({ walletId: 'w-ves', counterWalletId: null, amount: 1000, group: 'bank_income' })
  })

  it('una venta P2P del historial de ordenes lleva las dos billeteras y los dos montos', () => {
    const sale = row({ kind: 'transfer', group: 'p2p_orders', amount: 2, convertedAmount: 1000, fromCurrency: 'USDT', toCurrency: 'VEF', fee: 0.1 })
    expect(build([sale], 'binance_c2c')[0]).toMatchObject({ walletId: 'w-usdt', counterWalletId: 'w-ves', amount: 2, counterAmount: 1000, fee: 0.1 })
  })

  it('una orden del estado de cuenta va sin el monto del otro lado, que se pregunta despues', () => {
    const sale = row({ kind: 'transfer', group: 'p2p_ledger', p2pSide: 'sell', amount: 2, currency: 'USDT', fromCurrency: 'USDT' })
    expect(build([sale], 'binance_ledger')[0]).toMatchObject({ walletId: 'w-usdt', counterWalletId: 'w-ves', amount: 2, counterAmount: null })
  })

  it('una fila sin categoria no hace que el servidor rechace el archivo', () => {
    const sale = row({ kind: 'transfer', group: 'p2p_ledger', p2pSide: 'sell', category: '', currency: 'USDT', fromCurrency: 'USDT' })
    expect(build([sale], 'binance_ledger')[0]!.category).toBe('Transferencia')
  })

  it('lo anulado y los movimientos internos no se envian', () => {
    const rows = [row({ id: 'a', skipReason: 'Cancelada' }), row({ id: 'b', line: 3, group: 'internal' })]
    expect(build(rows)).toEqual([])
  })

  it('una fila sin datos propios tiene huella por su posicion en el archivo', () => {
    const parsed: ParsedImport = { profile: 'generic', title: 'Planilla', rows: [] }
    const first = rowFingerprints(row({ occurredOn: null }), parsed)
    expect(first).not.toEqual(rowFingerprints(row({ occurredOn: null, line: 3 }), parsed))
  })
})
