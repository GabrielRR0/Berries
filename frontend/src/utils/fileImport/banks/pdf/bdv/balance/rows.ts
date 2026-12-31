// De un movimiento del banco a una fila para importar.

// ---------- Importaciones ----------
import type { ImportRow } from '../../../../shared/types'
import { statementRow } from '../../shared/rows'
import type { CompleteMovement } from '../shared/types'

// ---------- Constantes ----------
const FEE = /^(cobro )?comision|^com /i
const UNBALANCED_NOTICE = 'El saldo del banco no cuadra con este movimiento: revisa el monto.'

// ---------- Funciones ----------
export const signedAmount = (movement: CompleteMovement) => movement.credit - Math.abs(movement.debit)

export function bdvRow(movement: CompleteMovement, line: number, balanced: boolean): ImportRow {
  const { date, reference, description, balance } = movement
  const signed = signedAmount(movement)
  const direction = signed > 0 ? 'in' : 'out'
  const fee = signed < 0 && FEE.test(description)
  const row = statementRow({
    line,
    date,
    description,
    reference,
    signed,
    group: signed > 0 ? 'bank_income' : fee ? 'bank_fee' : 'bank_expense',
    category: fee ? 'Comisión' : undefined,
    detail: reference ? [`Referencia ${reference}`] : [],
    fingerprint: `bdv|${reference ?? date}|${direction}|${Math.abs(signed).toFixed(2)}|${balance.toFixed(2)}`,
    // La huella del registro desde capturas, para no repetir lo ya cargado asi.
    alternates: reference ? [`ref|VEF|${reference}|${direction}`] : [],
    notice: balanced ? null : UNBALANCED_NOTICE,
  })
  return { ...row, currency: 'VEF' }
}
