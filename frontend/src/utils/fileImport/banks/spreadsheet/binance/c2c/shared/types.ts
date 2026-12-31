// ---------- Importaciones ----------
import type { CellDate } from '../../../../../shared/cells'
import type { TableRecord } from '../../../shared/table'

// ---------- Interfaces y tipos ----------
export type OrderColumn =
  | 'orderNumber'
  | 'orderType'
  | 'asset'
  | 'fiat'
  | 'totalPrice'
  | 'price'
  | 'quantity'
  | 'makerFee'
  | 'takerFee'
  | 'counterparty'
  | 'status'
  | 'createdAt'

// Una orden P2P ya leida.
export interface Order {
  record: TableRecord<OrderColumn>
  sell: boolean
  buy: boolean
  asset: string | null
  fiat: string | null
  total: number | null
  quantity: number | null
  fee: number
  created: CellDate | null
  number: string | null
}
