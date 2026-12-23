import { normalizeHeader } from './cells'
import { isBinanceC2cHeader, parseBinanceC2c } from './profiles/binanceC2c'
import { isBinanceLedgerHeader, parseBinanceLedger } from './profiles/binanceLedger'
import { isGenericHeader, parseGenericMovements } from './profiles/genericMovements'
import type { ParsedImport } from './types'

// Los encabezados no siempre estan en la primera fila (Binance pone su logo, el nombre y el
// periodo arriba): se buscan en las primeras filas.
const HEADER_SEARCH_ROWS = 40

export class UnknownFormatError extends Error {}

export function parseImportTable(rows: string[][], fileName: string): ParsedImport {
  let counter = 0
  const rowId = (line: number) => `import-${line}-${(counter += 1)}`
  const limit = Math.min(rows.length, HEADER_SEARCH_ROWS)
  for (let index = 0; index < limit; index += 1) {
    const headers = (rows[index] ?? []).map(normalizeHeader)
    if (isBinanceC2cHeader(headers)) return parseBinanceC2c(rows, index, { fileName, rowId })
    if (isBinanceLedgerHeader(headers)) return parseBinanceLedger(rows, index, { fileName, rowId })
  }
  for (let index = 0; index < limit; index += 1) {
    const headers = (rows[index] ?? []).map(normalizeHeader)
    if (isGenericHeader(headers)) return parseGenericMovements(rows, index, { rowId })
  }
  throw new UnknownFormatError(
    'No se reconocieron las columnas del archivo. Debe tener al menos "Fecha" y "Monto" (o "Cargo"/"Abono"), o ser el historial de órdenes P2P o el historial de transacciones de Binance. Descarga la plantilla para ver el formato.',
  )
}
