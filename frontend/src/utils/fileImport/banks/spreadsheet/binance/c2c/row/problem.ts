// Por que una orden no se puede importar.

// ---------- Importaciones ----------
import type { Order } from '../shared/types'

// ---------- Funciones ----------
export function orderProblem(order: Order): string | null {
  const { cell } = order.record
  const status = cell('status')
  if (!order.sell && !order.buy) return `Tipo de orden desconocido: "${cell('orderType') || 'vacío'}".`
  if (status && !/complet/i.test(status)) return `La orden figura como "${status}": solo se importan las completadas.`
  if (!order.asset || !order.fiat) return 'No se reconoce la moneda de la orden.'
  if (order.total === null || order.total <= 0 || order.quantity === null || order.quantity <= 0) return 'La orden no trae montos válidos.'
  if (!order.created) return 'La orden no trae una fecha válida.'
  if (order.buy && order.fee >= order.quantity) return 'La comisión es mayor que lo recibido.'
  return null
}
