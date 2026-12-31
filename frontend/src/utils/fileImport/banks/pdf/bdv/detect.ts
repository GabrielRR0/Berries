// Reconocer el PDF por los textos de su primera pagina.

// ---------- Importaciones ----------
import { lineText } from '../shared/layout'
import type { Line } from '../shared/layout'

// ---------- Funciones ----------
export function isBdvStatement(lines: Line[]): boolean {
  const texts = lines.filter((line) => line.page === 1).map((line) => lineText(line.items))
  return (
    texts.some((text) => /estado de cuenta moneda nacional/i.test(text)) &&
    texts.some((text) => /^referencia descripci[oó]n fecha mov d[eé]bito cr[eé]dito saldo$/i.test(text))
  )
}
