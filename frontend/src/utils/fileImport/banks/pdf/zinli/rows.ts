// De un movimiento de Zinli a una fila para importar.

// ---------- Importaciones ----------
import type { ImportGroupId } from '../../../shared/types'
import type { ImportRow } from '../../../shared/types'
import { statementRow } from '../shared/rows'
import type { ReadMovement } from './shared/types'

// ---------- Funciones ----------
function groupOf(reason: string, signed: number): ImportGroupId {
  if (/^recargaste/i.test(reason)) return 'wallet_topup'
  if (/^enviaste/i.test(reason)) return 'wallet_send'
  return signed > 0 ? 'bank_income' : 'bank_expense'
}

export function zinliRow(movement: ReadMovement, line: number): ImportRow {
  const { date, reason, reference, signed } = movement
  const direction = signed > 0 ? 'in' : 'out'
  const row = statementRow({
    line,
    date,
    description: [reason, movement.description].filter(Boolean).join(' · '),
    reference,
    signed,
    group: groupOf(reason, signed),
    detail: reference ? [`Referencia ${reference}`] : [],
    fingerprint: `zinli|${reference ?? date}|${direction}|${Math.abs(signed).toFixed(2)}`,
    alternates: reference ? [`ref|USD|${reference}|${direction}`] : [],
  })
  return { ...row, currency: 'USD' }
}
