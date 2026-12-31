// Recorre las filas siguiendo el saldo: cada una debe partir del anterior.

// ---------- Importaciones ----------
import type { ImportRow } from '../../../../shared/types'
import { cents } from '../../shared/rows'
import { bdvRow, signedAmount } from './rows'
import type { BdvMovement, BdvReading, CompleteMovement } from '../shared/types'

// ---------- Funciones ----------
function isComplete(movement: BdvMovement): movement is CompleteMovement {
  return movement.debit !== null && movement.credit !== null && movement.balance !== null
}

export function followBalance(movements: BdvMovement[]): { rows: ImportRow[]; reading: BdvReading } {
  const rows: ImportRow[] = []
  const reading: BdvReading = { opening: null, closing: null, credits: 0, broken: 0 }
  for (const movement of movements) {
    if (movement.mov === 'SI') {
      reading.opening = reading.closing = movement.balance
    } else if (!isComplete(movement)) {
      reading.broken += 1
    } else {
      const previous = reading.closing
      const balanced = previous === null || cents(previous) + cents(signedAmount(movement)) === cents(movement.balance)
      if (!balanced) reading.broken += 1
      reading.closing = movement.balance
      reading.credits += movement.credit
      rows.push(bdvRow(movement, rows.length + 1, balanced))
    }
  }
  return { rows, reading }
}
