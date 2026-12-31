import { formatCurrency } from '../../formatters/formatCurrency'

// Textos para mostrar monedas, montos y fechas.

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

export function isoDateLabel(iso: string | null): string {
  if (!iso) return ''
  const [year, month, day] = iso.split('-').map(Number) as [number, number, number]
  return new Date(year, month - 1, day).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' })
}
