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

// "Historial de órdenes C2C" que exporta Binance (P2P). Cada fila es una orden: vender USDT
// (salen USDT de Binance y llega moneda local a tu banco) o comprar USDT (sale moneda local y
// llegan USDT). Encabezados en espanol o ingles.
const COLUMNS = {
  orderNumber: ['numero de orden', 'order number'],
  orderType: ['tipo de orden', 'order type'],
  asset: ['activo', 'asset type', 'asset'],
  fiat: ['tipo de fiat', 'fiat type', 'fiat'],
  totalPrice: ['precio total', 'total price'],
  price: ['precio', 'price'],
  quantity: ['cantidad', 'quantity'],
  makerFee: ['comision del creador', 'maker fee'],
  takerFee: ['comision del tomador', 'taker fee'],
  counterparty: ['contraparte', 'counterparty', 'couterparty'],
  status: ['estado', 'status'],
  createdAt: ['hora de creacion', 'created time', 'create time'],
} as const

type ColumnKey = keyof typeof COLUMNS
const REQUIRED: ColumnKey[] = ['orderNumber', 'orderType', 'asset', 'fiat', 'totalPrice', 'quantity', 'createdAt']

export function isBinanceC2cHeader(headers: string[]): boolean {
  return REQUIRED.every((key) => findColumn(headers, COLUMNS[key]) !== -1)
}

function round(value: number, decimals = 8): number {
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}

export function parseBinanceC2c(
  rows: string[][],
  headerIndex: number,
  context: { fileName: string; rowId: (line: number) => string },
): ParsedImport {
  const rawHeaders = rows[headerIndex]!
  const headers = rawHeaders.map(normalizeHeader)
  const col = Object.fromEntries(
    (Object.keys(COLUMNS) as ColumnKey[]).map((key) => [key, findColumn(headers, COLUMNS[key])]),
  ) as Record<ColumnKey, number>
  // La zona horaria esta arriba de la tabla ("Periodo(UTC--4)") o en el nombre del archivo.
  const offset = findUtcOffset([...rows.slice(0, headerIndex).flat(), ...rawHeaders, context.fileName])

  const parsed: ImportRow[] = []
  for (let index = headerIndex + 1; index < rows.length; index += 1) {
    const cells = rows[index]!
    const cell = (key: ColumnKey) => (col[key] === -1 ? '' : (cells[col[key]] ?? '').trim())
    if (cells.every((value) => value.trim() === '')) continue

    const line = index + 1
    const sell = /^(sell|venta|vender)$/i.test(cell('orderType'))
    const buy = /^(buy|compra|comprar)$/i.test(cell('orderType'))
    const asset = berryCurrency(cell('asset'))
    const fiat = berryCurrency(cell('fiat'))
    const total = parsePlainNumber(cell('totalPrice'))
    const quantity = parsePlainNumber(cell('quantity'))
    const fee = round((parsePlainNumber(cell('makerFee')) ?? 0) + (parsePlainNumber(cell('takerFee')) ?? 0))
    const created = parseDateCell(cell('createdAt'))
    const status = cell('status')
    const counterparty = cell('counterparty') || null
    const orderNumber = cell('orderNumber') || null

    let skipReason: string | null = null
    if (!sell && !buy) skipReason = `Tipo de orden desconocido: "${cell('orderType') || 'vacío'}".`
    else if (status && !/complet/i.test(status)) skipReason = `La orden figura como "${status}": solo se importan las completadas.`
    else if (!asset || !fiat) skipReason = 'No se reconoce la moneda de la orden.'
    else if (total === null || total <= 0 || quantity === null || quantity <= 0) skipReason = 'La orden no trae montos válidos.'
    else if (!created) skipReason = 'La orden no trae una fecha válida.'
    else if (buy && fee >= quantity) skipReason = 'La comisión es mayor que lo recibido.'

    // Lo que tiene campo propio en la transferencia no se repite en el detalle: monedas (las
    // billeteras), importe en moneda local, fecha. Al vender, la cantidad es lo que sale de
    // Binance y la comision va como gasto aparte; al comprar, la comision se descuenta de lo
    // recibido, asi que la cantidad y la comision quedan escritas en el detalle.
    const stored = new Set<number>([col.orderNumber, col.asset, col.fiat, col.totalPrice, col.createdAt])
    if (sell) [col.quantity, col.makerFee, col.takerFee].forEach((column) => stored.add(column))
    const detail = [
      orderNumber ? `Orden P2P ${orderNumber}` : 'Orden P2P',
      ...describeColumns(rawHeaders, cells, stored),
      ...(buy && fee > 0 ? ['Comisión descontada de los USDT recibidos'] : []),
    ].join(' · ')

    const sellAmount = quantity ?? 0
    parsed.push({
      id: context.rowId(line),
      line,
      kind: 'transfer',
      label: `${sell ? 'Venta' : buy ? 'Compra' : 'Orden'} de ${cell('asset') || 'cripto'}${counterparty ? ` · ${counterparty}` : ''}`,
      occurredAt: created ? cellDateToIso(created, offset) : null,
      occurredOn: created?.date ?? null,
      time: created?.time ?? null,
      stamp: created ? cell('createdAt') : null,
      // Vender: salen USDT (cantidad, mas la comision aparte) y llega la moneda local.
      // Comprar: sale la moneda local y llegan los USDT menos la comision.
      amount: sell ? sellAmount : (total ?? 0),
      fee: sell ? fee : 0,
      convertedAmount: sell ? total : quantity !== null ? round(quantity - fee) : null,
      fromCurrency: sell ? asset : fiat,
      toCurrency: sell ? fiat : asset,
      currency: null,
      category: '',
      walletName: null,
      reference: orderNumber,
      detail,
      skipReason,
      notice: null,
      p2pSide: null,
      group: 'p2p_orders',
    })
  }
  return { profile: 'binance_c2c', title: 'Historial de órdenes P2P de Binance', rows: parsed }
}
