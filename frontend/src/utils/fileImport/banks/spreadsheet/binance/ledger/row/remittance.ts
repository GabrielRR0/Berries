// Como se registra una remesa ya unida.

// ---------- Importaciones ----------
import { DEFAULT_CATEGORY } from '../../../../shared/categories'
import type { Classified } from '../shared/types'

// ---------- Funciones ----------
export function classifyRemittance(change: number | null): Classified {
  const fee = change !== null && change < 0
  return {
    group: 'remittance',
    label: fee ? 'Comisión de remesa P2P' : 'Remesa P2P',
    category: fee ? 'Comisión' : DEFAULT_CATEGORY.income,
    notice: null,
    skipReason: change === 0 ? 'Remesa P2P sin diferencia neta: no movió tu saldo.' : null,
  }
}
