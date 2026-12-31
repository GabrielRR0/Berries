// Leer una orden y decidir si se puede importar.

// ---------- Importaciones ----------
import { berryCurrency, parseDateCell, parsePlainNumber } from '../../../../shared/cells'
import type { TableRecord } from '../../shared/table'
import { round } from './shared/round'
import type { Order, OrderColumn } from './shared/types'

// ---------- Funciones ----------
export function readOrder(record: TableRecord<OrderColumn>): Order {
  const { cell } = record
  return {
    record,
    sell: /^(sell|venta|vender)$/i.test(cell('orderType')),
    buy: /^(buy|compra|comprar)$/i.test(cell('orderType')),
    asset: berryCurrency(cell('asset')),
    fiat: berryCurrency(cell('fiat')),
    total: parsePlainNumber(cell('totalPrice')),
    quantity: parsePlainNumber(cell('quantity')),
    fee: round((parsePlainNumber(cell('makerFee')) ?? 0) + (parsePlainNumber(cell('takerFee')) ?? 0)),
    created: parseDateCell(cell('createdAt')),
    number: cell('orderNumber') || null,
  }
}

