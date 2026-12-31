// Motivos para no importar una fila, antes de mirar billeteras.

// ---------- Importaciones ----------
import { MAX_IMPORT_AMOUNT } from '../../shared/limits'
import type { ImportRow } from '../../shared/types'
import { excludedReason } from '../shared/importGroups'
import { isOrderNumber } from './shared/fingerprint'
import { skippedRow } from './shared/results'
import type { PlanContext, PlannedRow } from '../shared/types'

// ---------- Funciones ----------
// Un estado de cuenta repite referencias entre movimientos distintos: ahi manda su huella.
const identity = (row: ImportRow) => row.fingerprint ?? row.reference

// La primera aparicion de una huella es la que vale, en el orden del archivo.
export function firstLinesById(rows: ImportRow[]): Map<string, number> {
  const firstLines = new Map<string, number>()
  for (const row of [...rows].sort((a, b) => a.line - b.line)) {
    const id = identity(row)
    if (id && !firstLines.has(id)) firstLines.set(id, row.line)
  }
  return firstLines
}

function duplicateReason(row: ImportRow, context: PlanContext): string | null {
  const isOrder = isOrderNumber(row.reference) && context.input.parsed.profile !== 'generic'
  const id = identity(row)
  const firstLine = id ? context.firstLines.get(id) : undefined
  if (firstLine !== undefined && firstLine !== row.line) {
    const what = isOrder ? 'número de orden' : 'número de referencia'
    return `El ${what} ${row.reference} se repite: ya viene en la fila ${firstLine} del archivo.`
  }
  if (!context.input.registeredRowIds.has(row.id)) return null
  return isOrder
    ? 'La orden ya estaba registrada en Berry (importada antes o desde una captura).'
    : 'Ya estaba registrado en Berry (se importó antes).'
}

function isTooLarge(row: ImportRow, manualAmount: number): boolean {
  return [row.amount, row.fee, row.convertedAmount ?? 0, manualAmount].some((value) => value > MAX_IMPORT_AMOUNT)
}

export function earlySkip(row: ImportRow, context: PlanContext): PlannedRow | null {
  // Primero lo repetido y lo ya registrado: una orden P2P del estado de cuenta que ya se importo
  // debe decir eso, no que le falta el historial de ordenes.
  const duplicate = duplicateReason(row, context)
  if (duplicate) return skippedRow(row, duplicate, true)
  if (row.skipReason) return skippedRow(row, row.skipReason)
  if (context.input.excluded?.has(row.group)) return skippedRow(row, excludedReason(row.group))
  if (isTooLarge(row, context.input.manualAmounts?.get(row.id) ?? 0)) {
    return skippedRow(row, 'El monto es demasiado grande para ser real: revisa esta fila en el archivo.')
  }
  return null
}
