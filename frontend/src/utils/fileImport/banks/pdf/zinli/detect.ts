// Reconocer el PDF por los textos de su primera pagina.

// ---------- Importaciones ----------
import { lineText } from '../shared/layout'
import type { Line } from '../shared/layout'
import { ZINLI_HEADER } from './shared/header'

// ---------- Funciones ----------
export function isZinliStatement(lines: Line[]): boolean {
  const texts = lines.filter((line) => line.page === 1).map((line) => lineText(line.items))
  return texts.some((text) => /resumen de movimientos/i.test(text)) && texts.some((text) => ZINLI_HEADER.test(text)) && texts.some((text) => /zinli/i.test(text))
}
