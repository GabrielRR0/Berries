// De una orden a una transferencia para importar.

// ---------- Importaciones ----------
import { cellDateToIso, describeColumns } from '../../../../../shared/cells'
import type { ImportRow } from '../../../../../shared/types'
import { orderProblem } from './problem'
import { round } from '../shared/round'
import type { Order, OrderColumn } from '../shared/types'

// ---------- Interfaces y tipos ----------
export interface RowContext {
  headers: string[]
  columns: Record<OrderColumn, number>
  utcOffset: number | null
  rowId: (line: number) => string
}

// ---------- Funciones ----------
// Lo que tiene campo propio no se repite en el detalle. Al comprar, la comision se descuenta de
// lo recibido, asi que cantidad y comision quedan escritas.
function detailOf(order: Order, { headers, columns }: RowContext): string {
  const stored = new Set([columns.orderNumber, columns.asset, columns.fiat, columns.totalPrice, columns.createdAt])
  if (order.sell) [columns.quantity, columns.makerFee, columns.takerFee].forEach((column) => stored.add(column))
  return [
    order.number ? `Orden P2P ${order.number}` : 'Orden P2P',
    ...describeColumns(headers, order.record.cells, stored),
    ...(order.buy && order.fee > 0 ? ['Comisión descontada de los USDT recibidos'] : []),
  ].join(' · ')
}

// Vender: salen USDT (la comision aparte) y llega la moneda local. Comprar: sale la moneda local
// y llegan los USDT menos la comision.
function amounts(order: Order) {
  if (order.sell) {
    return { amount: order.quantity ?? 0, fee: order.fee, convertedAmount: order.total, fromCurrency: order.asset, toCurrency: order.fiat }
  }
  const received = order.quantity !== null ? round(order.quantity - order.fee) : null
  return { amount: order.total ?? 0, fee: 0, convertedAmount: received, fromCurrency: order.fiat, toCurrency: order.asset }
}

function labelOf(order: Order): string {
  const action = order.sell ? 'Venta' : order.buy ? 'Compra' : 'Orden'
  const counterparty = order.record.cell('counterparty')
  return `${action} de ${order.record.cell('asset') || 'cripto'}${counterparty ? ` · ${counterparty}` : ''}`
}

export function orderRow(order: Order, context: RowContext): ImportRow {
  const { created } = order
  return {
    id: context.rowId(order.record.line),
    line: order.record.line,
    kind: 'transfer',
    label: labelOf(order),
    occurredAt: created ? cellDateToIso(created, context.utcOffset) : null,
    occurredOn: created?.date ?? null,
    time: created?.time ?? null,
    stamp: created ? order.record.cell('createdAt') : null,
    ...amounts(order),
    currency: null,
    category: '',
    walletName: null,
    reference: order.number,
    detail: detailOf(order, context),
    skipReason: orderProblem(order),
    notice: null,
    p2pSide: null,
    group: 'p2p_orders',
  }
}
