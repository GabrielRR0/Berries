// Comprobar lo leido contra las cifras de la cabecera.

// ---------- Importaciones ----------
import type { PdfItem } from '../../../../shared/types'
import type { StatementCheck } from '../../../../shared/types'
import { cents } from '../../shared/rows'
import { readBdvSummary } from './summary'
import type { BdvReading } from '../shared/types'

// ---------- Funciones ----------
// El total de debitos no se compara: el banco no suma ahi todos los cargos.
export function checkBdvStatement(items: PdfItem[], reading: BdvReading, rowCount: number): StatementCheck {
  const { count, closing, totalCredits } = readBdvSummary(items)
  const problems: string[] = []
  if (count !== null && count !== rowCount) problems.push(`el banco dice ${count} movimientos y se leyeron ${rowCount}`)
  if (reading.broken > 0) problems.push(`${reading.broken} no cuadran con el saldo`)
  if (closing !== null && reading.closing !== null && cents(closing) !== cents(reading.closing)) {
    problems.push('el saldo final no coincide')
  }
  if (reading.opening === null || closing === null || totalCredits === null) problems.push('no se encontró el resumen de la cabecera')
  else if (cents(totalCredits) !== cents(reading.credits)) problems.push('el total de créditos no coincide')
  return { ok: problems.length === 0, problems, opening: reading.opening, closing }
}
