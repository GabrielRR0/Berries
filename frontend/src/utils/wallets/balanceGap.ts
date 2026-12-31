// La diferencia entre lo que Berry tiene y lo que hay de verdad, dicha en palabras simples.

// ---------- Importaciones ----------
import { formatCurrency } from '../formatters/formatCurrency'

// ---------- Funciones ----------
// null: todavia no se escribio un monto.
export function balanceGap(current: number, real: number | string, currency: string): string | null {
  if (real === '' || !(Number(real) >= 0)) return null
  const cents = Math.round(Number(real) * 100) - Math.round(current * 100)
  if (cents === 0) return 'Cuadra: no hay nada que ajustar.'
  const amount = formatCurrency(Math.abs(cents) / 100, currency)
  return cents < 0
    ? `Berry tiene ${amount} de más. Suelen ser gastos o envíos que aún no están registrados.`
    : `A Berry le faltan ${amount}. Suele ser dinero que entró y aún no está registrado.`
}
