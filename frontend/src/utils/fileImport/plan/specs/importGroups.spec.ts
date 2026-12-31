import { describe, expect, it } from 'vitest'
import type { Wallet } from '../../../../services/wallets/interfaces/wallets.interface'
import { parseImportTable } from '../../banks/spreadsheet'
import { excludedGroups, groupOptions, needsGroupToggles } from '../shared/importGroups'
import type { ImportGroupPreference } from '../shared/importGroups'
import { currenciesInUse, defaultP2pWallets, defaultWalletChoice, p2pSidesInUse, planImport } from '../importPlan'
import { readTableFile } from '../../reading'
import { binanceRows, buildXlsx, ledgerRows } from '../../reading/specs/xlsxFixture'

const LEDGER_FILE = 'Binance-Historial-de-transacciones-202612230151(UTC--4)_x.xlsx'
const C2C_FILE = 'Binance-Historial-de-órdenes-C2C-202612181714(UTC--4)_x.xlsx'

function wallet(id: string, name: string, currency: string, balance: number): Wallet {
  return { id, name, currency, balance, createdAt: '2026-01-01T00:00:00Z' }
}
const WALLETS = [wallet('w-usdt', 'Binance', 'USDT', 500), wallet('w-ves', 'BDV', 'VEF', 0), wallet('w-usd', 'Zinli', 'USD', 1000)]

async function parse(rows: string[][], name: string) {
  return parseImportTable(await readTableFile(new File([buildXlsx(rows, { firstColumn: 2 }) as BlobPart], name)))
}

type LedgerEntry = Parameters<typeof ledgerRows>[0][number]

const LEDGER: LedgerEntry[] = [
  ['2026-11-05 11:15:38', 'P2P Trading', 'USDT', '-11', '20000000000000000002'],
  ['2026-11-06 13:16:20', 'P2P Trading', 'USDT', '148.14', '20000000000000000004'],
  ['2026-10-21 03:23:02', 'Simple Earn Flexible Interest', 'USDT', '0.0025', 'Binance Earn'],
  ['2026-10-21 03:56:32', 'Simple Earn Flexible Subscription', 'USDT', '-0.0025', 'Binance Earn'],
  ['2026-12-11 04:57:52', 'Card - Transaction', 'USDT', '-6.96', ''],
]

function plan(parsed: Awaited<ReturnType<typeof parse>>, preference: ImportGroupPreference) {
  const excluded = excludedGroups(parsed, preference)
  return planImport({
    parsed,
    wallets: WALLETS,
    choice: defaultWalletChoice(currenciesInUse(parsed, WALLETS, excluded), WALLETS, {}),
    importKeys: new Map(),
    registeredRowIds: new Set(),
    p2pWallets: defaultP2pWallets(WALLETS, {}),
    excluded,
  })
}

describe('qué importar', () => {
  it('cada fila del estado de cuenta tiene su tipo, con cuantas filas trae cada uno', async () => {
    const parsed = await parse(ledgerRows(LEDGER), LEDGER_FILE)
    expect(parsed.rows.map((row) => row.group)).toEqual(['p2p_ledger', 'p2p_ledger', 'interest', 'internal', 'card'])
    const options = groupOptions(parsed, {})
    expect(options.map((option) => [option.id, option.rows, option.on, option.locked])).toEqual([
      ['p2p_ledger', 2, false, false],
      ['interest', 1, true, false],
      ['card', 1, true, false],
      ['internal', 1, false, true],
    ])
    expect(options[0]!.incomplete).toBe(true)
    expect(options[0]!.description).toMatch(/solo trae los USDT/)
  })

  it('las P2P del estado de cuenta vienen apagadas: se saltan con el motivo y no piden monto ni billetera', async () => {
    const parsed = await parse(ledgerRows(LEDGER), LEDGER_FILE)
    const planned = plan(parsed, {})
    const p2p = planned.filter((entry) => entry.row.group === 'p2p_ledger')
    expect(p2p.map((entry) => [entry.skipReason, entry.amountInput])).toEqual([
      ['Desactivaste «Órdenes P2P» en Qué importar.', null],
      ['Desactivaste «Órdenes P2P» en Qué importar.', null],
    ])
    expect(p2pSidesInUse(parsed, excludedGroups(parsed, {}))).toEqual({ sell: false, buy: false })
    // Lo demas se importa igual.
    expect(planned.filter((entry) => entry.operation).map((entry) => entry.row.group)).toEqual(['interest', 'card'])
  })

  it('encender las P2P vuelve a pedir el monto; apagar un tipo lo salta', async () => {
    const parsed = await parse(ledgerRows(LEDGER), LEDGER_FILE)
    const planned = plan(parsed, { p2p_ledger: true, card: false })
    expect(planned.find((entry) => entry.row.group === 'p2p_ledger')!.amountInput).not.toBeNull()
    expect(planned.find((entry) => entry.row.group === 'card')!.skipReason).toBe('Desactivaste «Tarjeta Binance» en Qué importar.')
    expect(planned.find((entry) => entry.row.group === 'internal')!.skipReason).toMatch(/Movimiento interno/)
  })

  it('una moneda que solo usan filas apagadas no pide billetera', async () => {
    const parsed = await parse(ledgerRows([['2026-12-11 04:57:52', 'Card - Transaction', 'USDC', '-0.11', ''], LEDGER[2]!]), LEDGER_FILE)
    expect(currenciesInUse(parsed, WALLETS, excludedGroups(parsed, {}))).toEqual(['USDT', 'USDC'])
    expect(currenciesInUse(parsed, WALLETS, excludedGroups(parsed, { card: false }))).toEqual(['USDT'])
  })

  it('el historial de ordenes P2P trae los dos montos: un solo tipo, encendido, sin seccion', async () => {
    const parsed = await parse(
      binanceRows([['20000000000000000002', 'Sell', 'USDT', 'VES', '10927.966', '998.9', '10.94', '', '', '0.06', 'X', 'Completed', '2026-11-05 10:54:27']]),
      C2C_FILE,
    )
    const options = groupOptions(parsed, {})
    expect(options.map((option) => [option.id, option.on])).toEqual([['p2p_orders', true]])
    expect(needsGroupToggles(options)).toBe(false)
    // Si el usuario lo apago, la seccion aparece para poder encenderlo.
    expect(needsGroupToggles(groupOptions(parsed, { p2p_orders: false }))).toBe(true)
  })
})
