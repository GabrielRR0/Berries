// ENTRADA: "Resumen de movimientos" de Zinli (PDF). Columnas: Fecha, Motivo, Descripcion,
// Referencia, Monto con signo.
// Empieza en parseZinliStatement: lee las filas -> arma cada una -> comprueba los saldos del mes.

// ---------- Importaciones ----------
import type { PdfItem } from '../../../shared/types'
import type { ParsedImport } from '../../../shared/types'
import { toLines } from '../shared/layout'
import { checkZinliStatement } from './checks'
import { readZinliMovements } from './movements'
import { zinliRow } from './rows'
import type { ReadMovement, ZinliMovement } from './shared/types'

// ---------- Funciones ----------
const hasAmount = (movement: ZinliMovement): movement is ReadMovement => movement.signed !== null

export function parseZinliStatement(items: PdfItem[]): ParsedImport {
  const lines = toLines(items)
  const movements = readZinliMovements(items, lines)
  const read = movements.filter(hasAmount)
  return {
    profile: 'zinli_statement',
    title: 'Resumen de movimientos de Zinli',
    rows: read.map((movement, index) => zinliRow(movement, index + 1)),
    walletHints: ['zinli'],
    check: checkZinliStatement(lines, read, movements.length - read.length),
  }
}

// ---------- Lo que se usa desde fuera ----------
export { isZinliStatement } from './detect'
