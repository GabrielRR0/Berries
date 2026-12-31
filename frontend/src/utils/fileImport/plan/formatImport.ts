import { formatCurrency } from '../../formatters/formatCurrency'
import type { PlannedRow } from './shared/types'
import type { ImportSummary } from './shared/importSummary'
import type { ImportRow } from '../shared/types'

// Textos de la vista previa de una fila.

const CURRENCY_NAMES: Record<string, string> = { VEF: 'Bs', USDT: 'USDT', USD: 'USD' }

export function currencyName(code: string): string {
  return CURRENCY_NAMES[code] ?? code
}

export function money(amount: number, currency: string | null): string {
  // Intereses de Earn de fracciones de centavo: con 2 decimales se verian como 0.
  if (amount !== 0 && Math.abs(amount) < 0.01) {
    const tiny = amount.toLocaleString('es', { maximumSignificantDigits: 3 })
    return currency ? `${tiny} ${currency}` : tiny
  }
  if (!currency) return amount.toLocaleString('es', { maximumFractionDigits: 2 })
  try {
    return formatCurrency(amount, currency)
  } catch {
    return `${amount.toLocaleString('es', { maximumFractionDigits: 2 })} ${currency}`
  }
}

// "Orden 2295…" para un numero de orden P2P, "Ref. A-1" para cualquier otra referencia.
export function referenceLabel(reference: string | null): string | null {
  if (!reference) return null
  return /^\d{10,}$/.test(reference) ? `Orden ${reference}` : `Ref. ${reference}`
}

// "05 nov 2026 · 10:54"
export function rowDate(row: ImportRow): string {
  if (!row.occurredOn) return 'Sin fecha'
  const [year, month, day] = row.occurredOn.split('-').map(Number) as [number, number, number]
  const date = new Date(year, month - 1, day).toLocaleDateString('es', { day: '2-digit', month: 'short', year: 'numeric' })
  return row.time ? `${date} · ${row.time}` : date
}

// "10.94 USDT (+0.06 comisión) → Bs 10.927,97"
export function rowAmounts(row: ImportRow): string {
  if (row.kind !== 'transfer') return `${row.kind === 'income' ? '+' : '−'}${money(row.amount, row.currency)}`
  const fee = row.fee > 0 ? ` (+${money(row.fee, row.fromCurrency)} comisión)` : ''
  return `${money(row.amount, row.fromCurrency)}${fee} → ${money(row.convertedAmount ?? 0, row.toCurrency)}`
}

// Montos de una fila ya planificada: en una orden P2P del estado de cuenta el otro lado es el que
// escribio el usuario (o "?" mientras falta).
export function plannedAmounts(entry: PlannedRow): string {
  const { row } = entry
  if (!row.p2pSide) return rowAmounts(row)
  const usdt = money(row.amount, row.currency)
  const input = entry.amountInput
  const other = input ? (input.value ? money(input.value, input.currency) : `? ${currencyName(input.currency)}`) : ''
  if (!other) return row.p2pSide === 'sell' ? `−${usdt}` : `+${usdt}`
  return row.p2pSide === 'sell' ? `${usdt} → ${other}` : `${other} → ${usdt}`
}

export function isoDateLabel(iso: string | null): string {
  if (!iso) return ''
  const [year, month, day] = iso.split('-').map(Number) as [number, number, number]
  return new Date(year, month - 1, day).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' })
}

// "56 ingresos" / "+0,41 USDT, +1,96 USDC" para la tarjeta de resumen.
export function movementTotalLines(summary: ImportSummary): { title: string; amounts: string }[] {
  const lines: { title: string; amounts: string }[] = []
  const describe = (byCurrency: Record<string, number>, sign: string) =>
    Object.entries(byCurrency)
      .map(([currency, amount]) => `${sign}${money(amount, currency || null)}`)
      .join(', ')
  if (summary.incomes.count > 0) {
    lines.push({ title: `${summary.incomes.count} ${summary.incomes.count === 1 ? 'ingreso' : 'ingresos'}`, amounts: describe(summary.incomes.byCurrency, '+') })
  }
  if (summary.expenses.count > 0) {
    lines.push({ title: `${summary.expenses.count} ${summary.expenses.count === 1 ? 'gasto' : 'gastos'}`, amounts: describe(summary.expenses.byCurrency, '−') })
  }
  return lines
}
