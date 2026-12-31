// ENTRADA de las planillas: que formato es. Para agregar otro: su carpeta aqui y una linea en FORMATS.
// Empieza en parseImportTable: busca la fila de encabezados -> el formato que la reconoce -> lo interpreta.

// ---------- Importaciones ----------
import { normalizeHeader } from '../../shared/cells'
import type { ParsedImport } from '../../shared/types'
import { isBinanceC2cHeader, isBinanceLedgerHeader, parseBinanceC2c, parseBinanceLedger } from './binance'
import { isGenericHeader, parseGenericMovements } from './generic'
import { UnknownFormatError } from '../shared/errors'

// ---------- Interfaces y tipos ----------
interface TableFormat {
  matches: (headers: string[]) => boolean
  parse: (rows: string[][], headerIndex: number, context: { rowId: (line: number) => string }) => ParsedImport
}

// ---------- Constantes ----------
// Los encabezados no siempre estan en la primera fila (Binance pone su logo, el nombre y el
// periodo arriba): se buscan en las primeras filas.
const HEADER_SEARCH_ROWS = 40

// Por grupos, en orden: la planilla propia va al final porque sus columnas son muy comunes.
const FORMATS: TableFormat[][] = [
  [
    { matches: isBinanceC2cHeader, parse: parseBinanceC2c },
    { matches: isBinanceLedgerHeader, parse: parseBinanceLedger },
  ],
  [{ matches: isGenericHeader, parse: parseGenericMovements }],
]

const UNKNOWN_TABLE =
  'No se reconocieron las columnas del archivo. Debe tener al menos "Fecha" y "Monto" (o "Cargo"/"Abono"), o ser el historial de órdenes P2P o el historial de transacciones de Binance. Descarga la plantilla para ver el formato.'

// ---------- Funciones ----------
function rowIdFactory() {
  let counter = 0
  return (line: number) => `import-${line}-${(counter += 1)}`
}

export function parseImportTable(rows: string[][]): ParsedImport {
  const rowId = rowIdFactory()
  const headerRows = rows.slice(0, HEADER_SEARCH_ROWS).map((row) => row.map(normalizeHeader))
  for (const formats of FORMATS) {
    for (const [index, headers] of headerRows.entries()) {
      const format = formats.find((candidate) => candidate.matches(headers))
      if (format) return format.parse(rows, index, { rowId })
    }
  }
  throw new UnknownFormatError(UNKNOWN_TABLE)
}

// ---------- Lo que se usa desde fuera ----------
export { downloadImportTemplate } from './generic'
