// ENTRADA: estado de cuenta del Banco de Venezuela (PDF). Columnas: Referencia, Descripcion,
// Fecha, Mov (ND sale, NC entra), Debito, Credito, Saldo. No trae hora.
// Empieza en parseBdvStatement: lee las filas -> sigue el saldo -> comprueba contra la cabecera.

// ---------- Importaciones ----------
import type { PdfItem } from '../../../shared/types'
import type { ParsedImport } from '../../../shared'
import { followBalance } from './balance'
import { checkBdvStatement } from './checks'
import { readBdvMovements } from './movements'

// ---------- Funciones ----------
export function parseBdvStatement(items: PdfItem[]): ParsedImport {
  const { rows, reading } = followBalance(readBdvMovements(items))
  return {
    profile: 'bdv_statement',
    title: 'Estado de cuenta del Banco de Venezuela',
    rows,
    walletHints: ['bdv', 'venezuela'],
    check: checkBdvStatement(items, reading, rows.length),
  }
}

// ---------- Lo que se usa desde fuera ----------
export { isBdvStatement } from './detect'
