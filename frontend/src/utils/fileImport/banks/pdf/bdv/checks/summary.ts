// Cifras que el banco declara en la cabecera, para comprobar la lectura.

// ---------- Importaciones ----------
import { parseLooseNumber } from '../../../../shared/cells'
import type { PdfItem } from '../../../../shared/types'

// ---------- Interfaces y tipos ----------
export interface BdvSummary {
  closing: number | null
  count: number | null
  totalCredits: number | null
}

// ---------- Funciones ----------
// El valor escrito debajo de un titulo del resumen.
function summaryValue(items: PdfItem[], title: RegExp): number | null {
  const header = items.find((item) => item.page === 1 && title.test(item.text.trim()))
  if (!header) return null
  const center = header.x + header.width / 2
  const below = items
    .filter((item) => item.page === 1 && header.y - item.y > 2 && header.y - item.y < 25)
    .filter((item) => Math.abs(item.x + item.width / 2 - center) < 30)
    .sort((a, b) => b.y - a.y)[0]
  return below ? parseLooseNumber(below.text) : null
}

export function readBdvSummary(items: PdfItem[]): BdvSummary {
  return {
    closing: summaryValue(items, /^saldo final$/i),
    count: summaryValue(items, /^total transacciones$/i),
    totalCredits: summaryValue(items, /^total cr[eé]ditos$/i),
  }
}
