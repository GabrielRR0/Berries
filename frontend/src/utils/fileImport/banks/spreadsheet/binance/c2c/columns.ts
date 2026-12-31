// ---------- Importaciones ----------
import type { ColumnAliases } from '../../shared/table'
import type { OrderColumn } from './shared/types'

// ---------- Constantes ----------
export const ORDER_COLUMNS: ColumnAliases<OrderColumn> = {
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
}

export const ORDER_REQUIRED: OrderColumn[] = ['orderNumber', 'orderType', 'asset', 'fiat', 'totalPrice', 'quantity', 'createdAt']
