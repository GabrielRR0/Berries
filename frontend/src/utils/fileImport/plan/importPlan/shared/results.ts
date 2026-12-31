// Las dos formas en que puede quedar una fila: se salta o se importa.

// ---------- Importaciones ----------
import type { ImportRow } from '../../../shared/types'
import type { AmountInput, PlannedFlow, PlannedOperation, PlannedRow } from '../../shared/types'

// ---------- Interfaces y tipos ----------
interface Planned {
  operation: PlannedOperation
  warning?: string | null
  amountInput?: AmountInput | null
  flow?: PlannedFlow | null
}

// ---------- Funciones ----------
export function skippedRow(row: ImportRow, reason: string, duplicate = false, amountInput: AmountInput | null = null): PlannedRow {
  return { row, skipReason: reason, warning: null, notice: null, duplicate, amountInput, flow: null, operation: null }
}

export function plannedRow(row: ImportRow, planned: Planned): PlannedRow {
  const { operation, warning = null, amountInput = null, flow = null } = planned
  return { row, skipReason: null, warning, notice: row.notice, duplicate: false, amountInput, flow, operation }
}
