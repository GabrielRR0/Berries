import {
  berryCurrency,
  cellDateToIso,
  describeColumns,
  findColumn,
  findUtcOffset,
  normalizeHeader,
  parseDateCell,
  parsePlainNumber,
} from '../cells'
import type { ImportRow, ParsedImport } from '../types'
import type { ImportGroupId } from '../importGroups'
import { DEFAULT_CATEGORY } from './genericMovements'

// "Historial de transacciones" de Binance: el estado de cuenta de la billetera, una fila por
// cada cambio de saldo (intereses de Earn, ordenes P2P, Binance Pay, tarjeta...). Encabezados
// en espanol o ingles (el export en ingles los escribe "User_ID", "UTC_Time", "Coin"...).
const COLUMNS = {
  userId: ['id de usuario', 'user id'],
  time: ['tiempo', 'utc time', 'time', 'fecha'],
  account: ['cuenta', 'account'],
  operation: ['operacion', 'operation'],
  coin: ['moneda', 'coin'],
  change: ['cambio', 'change'],
  remark: ['observacion', 'remark'],
} as const

type ColumnKey = keyof typeof COLUMNS
const REQUIRED: ColumnKey[] = ['time', 'operation', 'coin', 'change']

// Plata que solo cambia de lugar dentro de Binance (Spot <-> Earn, Spot <-> Funding): el saldo
// total de la billetera de Binance en Berry no cambia.
const INTERNAL_OPERATION =
  /(simple earn (flexible|locked) (subscription|redemption))|(savings (purchase|redemption))|(staking (purchase|redemption))|(transfer between)|(main and funding)|(transfer (in|out|to|from) (spot|funding|earn))/
const P2P_TRADING = /^p2p trading$/
const P2P_REMITTANCE = /^p2p remittance$/
const INTEREST = /(interest|distribution|airdrop|cashback|rebate|reward)/
const CARD = /^card transaction$/
const PAY_TRANSFER = /^(transfer|binance pay|pay)$/
const DEPOSIT = /^deposit$/
const WITHDRAW = /^withdraw(al)?$/

export function isBinanceLedgerHeader(headers: string[]): boolean {
  return REQUIRED.every((key) => findColumn(headers, COLUMNS[key]) !== -1)
}

interface LedgerEntry {
  line: number
  cells: string[]
  operation: string
  normalizedOperation: string
  coin: string | null
  change: number | null
  stamp: string
  remark: string
}

interface Classified {
  group: ImportGroupId
  label: string
  category: string
  notice: string | null
  skipReason: string | null
}

function classify(entry: LedgerEntry, income: boolean): Classified {
  const op = entry.normalizedOperation
  const base = { notice: null, skipReason: null, category: DEFAULT_CATEGORY[income ? 'income' : 'expense'] }
  if (INTERNAL_OPERATION.test(op)) {
    return {
      ...base,
      group: 'internal',
      label: entry.operation,
      skipReason: 'Movimiento interno de Binance (entre Spot y Earn/Funding): tu saldo total no cambia.',
    }
  }
  if (P2P_TRADING.test(op)) return { ...base, group: 'p2p_ledger', label: income ? 'Compra P2P de USDT' : 'Venta P2P de USDT' }
  if (INTEREST.test(op)) return { ...base, group: 'interest', label: /simple earn/.test(op) ? 'Interés de Simple Earn' : entry.operation }
  if (CARD.test(op)) return { ...base, group: 'card', label: income ? 'Reembolso de tarjeta Binance' : 'Pago con tarjeta Binance' }
  if (PAY_TRANSFER.test(op) && /binance pay/i.test(entry.remark)) {
    return { ...base, group: 'binance_pay', label: income ? 'Binance Pay recibido' : 'Binance Pay enviado' }
  }
  const ownWalletHint = 'Si es entre tus propias billeteras, omítelo y regístralo como transferencia.'
  if (DEPOSIT.test(op)) return { ...base, group: 'deposit_withdraw', label: 'Depósito en Binance', notice: ownWalletHint }
  if (WITHDRAW.test(op)) return { ...base, group: 'deposit_withdraw', label: 'Retiro de Binance', notice: ownWalletHint }
  return {
    ...base,
    group: 'other',
    label: entry.operation,
    notice: `Operación "${entry.operation}" no reconocida: se registra como ${income ? 'ingreso' : 'gasto'}. Revísala.`,
  }
}

function round8(value: number): number {
  return Math.round(value * 1e8) / 1e8
}

export function parseBinanceLedger(
  rows: string[][],
  headerIndex: number,
  context: { fileName: string; rowId: (line: number) => string },
): ParsedImport {
  const rawHeaders = rows[headerIndex]!
  const headers = rawHeaders.map(normalizeHeader)
  const col = Object.fromEntries(
    (Object.keys(COLUMNS) as ColumnKey[]).map((key) => [key, findColumn(headers, COLUMNS[key])]),
  ) as Record<ColumnKey, number>
  const offset = findUtcOffset([...rows.slice(0, headerIndex).flat(), ...rawHeaders, context.fileName]) ?? (headers.includes('utc time') ? 0 : null)
  // Lo que tiene campo propio: fecha, moneda (la billetera) y el cambio (el monto).
  const stored = new Set<number>([col.time, col.coin, col.change])

  const entries: LedgerEntry[] = []
  for (let index = headerIndex + 1; index < rows.length; index += 1) {
    const cells = rows[index]!
    if (cells.every((value) => value.trim() === '')) continue
    const cell = (key: ColumnKey) => (col[key] === -1 ? '' : (cells[col[key]] ?? '').trim())
    entries.push({
      line: index + 1,
      cells,
      operation: cell('operation'),
      normalizedOperation: normalizeHeader(cell('operation')),
      coin: berryCurrency(cell('coin')),
      change: parsePlainNumber(cell('change')),
      stamp: cell('time'),
      remark: cell('remark'),
    })
  }

  // Una remesa P2P son dos filas a la misma hora (sale X, vuelve X menos la comision): se unen
  // en una sola, la comision que se cobro.
  const remittanceGroups = new Map<string, LedgerEntry[]>()
  for (const entry of entries) {
    if (!P2P_REMITTANCE.test(entry.normalizedOperation)) continue
    const key = `${entry.stamp}|${entry.coin}`
    remittanceGroups.set(key, [...(remittanceGroups.get(key) ?? []), entry])
  }

  const parsed: ImportRow[] = []
  for (const entry of entries) {
    const date = parseDateCell(entry.stamp)
    let change = entry.change
    let detailParts = describeColumns(rawHeaders, entry.cells, stored)
    let classified: Classified

    if (P2P_REMITTANCE.test(entry.normalizedOperation)) {
      const group = remittanceGroups.get(`${entry.stamp}|${entry.coin}`)!
      // Solo la primera fila del grupo representa la remesa; las demas van en su detalle.
      if (group[0] !== entry) continue
      change = group.every((item) => item.change !== null) ? round8(group.reduce((sum, item) => sum + item.change!, 0)) : null
      detailParts = group.map(
        (item) => `Fila ${item.line}: ${item.change} ${item.coin ?? ''} · ${describeColumns(rawHeaders, item.cells, stored).join(' · ')}`,
      )
      const fee = change !== null && change < 0
      classified = {
        group: 'remittance',
        label: fee ? 'Comisión de remesa P2P' : 'Remesa P2P',
        category: fee ? 'Comisión' : DEFAULT_CATEGORY.income,
        notice: null,
        skipReason: change === 0 ? 'Remesa P2P sin diferencia neta: no movió tu saldo.' : null,
      }
    } else {
      classified = classify(entry, (change ?? 0) > 0)
    }

    let skipReason = classified.skipReason
    if (!skipReason) {
      if (change === null || change === 0) skipReason = 'La fila no trae un cambio de saldo válido.'
      else if (!entry.coin) skipReason = 'No se reconoce la moneda de la fila.'
      else if (!date) skipReason = 'La fila no trae una fecha válida.'
    }

    const income = (change ?? 0) > 0
    // Orden P2P: es una transferencia entre Binance (USDT) y tu banco o Zinli. Aqui solo se ve el
    // lado en USDT (con la comision incluida); el otro lado lo completa la configuracion P2P.
    const p2pSide = P2P_TRADING.test(entry.normalizedOperation) ? (income ? 'buy' : 'sell') : null
    parsed.push({
      id: context.rowId(entry.line),
      line: entry.line,
      kind: p2pSide ? 'transfer' : income ? 'income' : 'expense',
      label: classified.label,
      occurredAt: date ? cellDateToIso(date, offset) : null,
      occurredOn: date?.date ?? null,
      time: date?.time ?? null,
      stamp: date ? entry.stamp : null,
      amount: Math.abs(change ?? 0),
      fee: 0,
      convertedAmount: null,
      fromCurrency: p2pSide === 'sell' ? entry.coin : null,
      toCurrency: p2pSide === 'buy' ? entry.coin : null,
      currency: entry.coin,
      category: classified.category,
      walletName: null,
      reference: P2P_TRADING.test(entry.normalizedOperation) && /^\d{10,}$/.test(entry.remark) ? entry.remark : null,
      detail: detailParts.join(' · '),
      skipReason,
      notice: classified.notice,
      p2pSide,
      group: classified.group,
    })
  }
  return { profile: 'binance_ledger', title: 'Historial de transacciones de Binance', rows: parsed }
}
