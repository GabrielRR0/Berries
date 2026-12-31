// Lo comun de los perfiles de estado de cuenta en PDF.

// ---------- Importaciones ----------
import { cellDateToIso, parseDateCell } from '../../../shared/cells'
import type { ImportGroupId } from '../../../shared/types'
import { DEFAULT_CATEGORY } from '../../shared/categories'
import type { ImportRow } from '../../../shared/types'

// ---------- Interfaces y tipos ----------
interface StatementMovement {
  line: number
  date: string
  description: string
  reference: string | null
  // Positivo entra, negativo sale.
  signed: number
  group: ImportGroupId
  category?: string
  detail: string[]
  fingerprint: string
  alternates?: string[]
  notice?: string | null
}

// ---------- Funciones ----------
export const cents = (value: number) => Math.round(value * 100)

export function statementRow(movement: StatementMovement): ImportRow {
  const kind = movement.signed >= 0 ? 'income' : 'expense'
  const date = parseDateCell(movement.date)
  return {
    id: `import-pdf-${movement.line}`,
    line: movement.line,
    kind,
    label: movement.description || (kind === 'income' ? 'Ingreso' : 'Gasto'),
    occurredAt: date ? cellDateToIso(date, null) : null,
    occurredOn: date?.date ?? null,
    time: null,
    stamp: null,
    amount: Math.abs(movement.signed),
    fee: 0,
    convertedAmount: null,
    fromCurrency: null,
    toCurrency: null,
    currency: null,
    category: movement.category ?? DEFAULT_CATEGORY[kind],
    walletName: null,
    reference: movement.reference,
    detail: [movement.description, ...movement.detail].filter(Boolean).join(' · '),
    skipReason: !date ? 'La fila no trae una fecha válida.' : movement.signed === 0 ? 'La fila no mueve dinero.' : null,
    notice: movement.notice ?? null,
    p2pSide: null,
    group: movement.group,
    fingerprint: movement.fingerprint,
    alternateFingerprints: movement.alternates,
  }
}
