// Saldo inicial + movimientos debe dar el saldo final.

// ---------- Importaciones ----------
import { parseLooseNumber } from '../../../shared/cells'
import type { StatementCheck } from '../../../shared/types'
import { cents } from '../shared/rows'
import { lineText } from '../shared/layout'
import type { Line } from '../shared/layout'
import type { ReadMovement } from './shared/types'

// ---------- Funciones ----------
// "Saldo inicial del mes: $1.01" -> 1.01
function labelled(lines: Line[], label: RegExp): number | null {
  for (const line of lines) {
    const match = lineText(line.items).replace(/\s+/g, ' ').match(label)
    if (match) return parseLooseNumber(match[1]!)
  }
  return null
}

export function checkZinliStatement(lines: Line[], movements: ReadMovement[], unread: number): StatementCheck {
  const opening = labelled(lines, /saldo inicial del mes:\s*\$?\s*([\d.,-]+)/i)
  const closing = labelled(lines, /saldo final del mes:\s*\$?\s*([\d.,-]+)/i)
  const total = movements.reduce((sum, movement) => sum + cents(movement.signed), 0)
  const problems: string[] = []
  if (unread > 0) problems.push(`${unread} movimientos sin monto legible`)
  if (opening === null || closing === null) problems.push('no se encontraron los saldos del mes')
  else if (cents(opening) + total !== cents(closing)) problems.push('la suma de los movimientos no llega al saldo final')
  return { ok: problems.length === 0, problems, opening, closing }
}
