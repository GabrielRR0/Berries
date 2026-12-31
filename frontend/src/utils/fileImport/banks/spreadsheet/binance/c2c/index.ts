// ENTRADA: "Historial de órdenes C2C" (P2P) de Binance. Cada fila es vender o comprar USDT.
// Empieza en parseBinanceC2c: ubica las columnas -> lee cada orden -> arma su transferencia.

// ---------- Importaciones ----------
import { findUtcOffset } from '../../../../shared/cells'
import type { ParsedImport } from '../../../../shared/types'
import { hasColumns, readColumns } from '../../shared/table'
import { ORDER_COLUMNS, ORDER_REQUIRED } from './columns'
import { readOrder } from './order'
import { orderRow } from './row'

// ---------- Funciones ----------
export function isBinanceC2cHeader(headers: string[]): boolean {
  return hasColumns(headers, ORDER_COLUMNS, ORDER_REQUIRED)
}

export function parseBinanceC2c(rows: string[][], headerIndex: number, context: { rowId: (line: number) => string }): ParsedImport {
  const table = readColumns(rows, headerIndex, ORDER_COLUMNS)
  const rowContext = {
    headers: table.headers,
    columns: table.columns,
    // La zona horaria esta arriba de la tabla ("Periodo(UTC--4)").
    utcOffset: findUtcOffset(rows.slice(0, headerIndex + 1).flat()),
    rowId: context.rowId,
  }
  return {
    profile: 'binance_c2c',
    title: 'Historial de órdenes P2P de Binance',
    rows: table.records.map((record) => orderRow(readOrder(record), rowContext)),
  }
}
