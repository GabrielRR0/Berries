// Arma la tabla de un estado de cuenta a partir de las posiciones del texto. Una fila se ancla
// en su fecha; las descripciones de varias lineas quedan centradas alrededor de ella.

// ---------- Importaciones ----------
import type { PdfItem } from '../../../shared/types'

// ---------- Interfaces y tipos ----------
export interface Line {
  page: number
  y: number
  items: PdfItem[]
}

// ---------- Funciones ----------
// Trozos a la misma altura, de izquierda a derecha.
export function toLines(items: PdfItem[], tolerance = 2): Line[] {
  const sorted = [...items].sort((a, b) => a.page - b.page || b.y - a.y || a.x - b.x)
  const lines: Line[] = []
  for (const item of sorted) {
    const last = lines[lines.length - 1]
    if (last && last.page === item.page && Math.abs(last.y - item.y) <= tolerance) last.items.push(item)
    else lines.push({ page: item.page, y: item.y, items: [item] })
  }
  for (const line of lines) line.items.sort((a, b) => a.x - b.x)
  return lines
}

// El texto de una linea; los trozos pegados (la ligadura "fi" viene suelta) se unen sin espacio.
export function lineText(items: PdfItem[]): string {
  let text = ''
  let end = Number.NEGATIVE_INFINITY
  for (const item of items) {
    text += text && item.x - end > 1 ? ` ${item.text}` : item.text
    end = item.x + item.width
  }
  return text.trim()
}

// Reparte los trozos de una columna entre las filas: cada uno va a la fila (ancla) mas cercana
// de su pagina, si esta a menos de `reach`.
export function assignToAnchors<T extends { page: number; y: number }>(anchors: T[], items: PdfItem[], reach: number): Map<T, PdfItem[]> {
  const byPage = new Map<number, T[]>()
  for (const anchor of anchors) byPage.set(anchor.page, [...(byPage.get(anchor.page) ?? []), anchor])
  const assigned = new Map<T, PdfItem[]>()
  for (const item of items) {
    let best: T | null = null
    for (const anchor of byPage.get(item.page) ?? []) {
      if (Math.abs(anchor.y - item.y) <= reach && (!best || Math.abs(anchor.y - item.y) < Math.abs(best.y - item.y))) best = anchor
    }
    if (best) assigned.set(best, [...(assigned.get(best) ?? []), item])
  }
  return assigned
}

export function joinDescription(items: PdfItem[] = []): string {
  return toLines(items)
    .map((line) => lineText(line.items))
    .join(' ')
}
