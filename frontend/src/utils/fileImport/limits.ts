// Topes de lo que se lee de un archivo, comprobados MIENTRAS se lee (no al final): un archivo
// armado a mano puede declarar la fila 1.048.576 o la columna XFD y, si se rellenara hasta
// ahi antes de contar, la pestana se quedaria sin memoria.
export const MAX_IMPORT_ROWS = 2000
// Los formatos conocidos usan menos de 20 columnas; una planilla propia, unas pocas mas.
export const MAX_IMPORT_COLUMNS = 100

// Ningun movimiento real llega a esto (ni en bolivares): una cifra mayor es un error del archivo
// o un archivo armado, y registrarla dejaria el saldo de la billetera sin sentido.
export const MAX_IMPORT_AMOUNT = 1e12

export class TableTooLargeError extends Error {}

export function checkRowCount(rows: number): void {
  if (rows > MAX_IMPORT_ROWS) {
    throw new TableTooLargeError(`El archivo tiene más de ${MAX_IMPORT_ROWS} filas. Divídelo en partes más pequeñas.`)
  }
}

export function checkColumnCount(columns: number): void {
  if (columns > MAX_IMPORT_COLUMNS) {
    throw new TableTooLargeError(`El archivo tiene más de ${MAX_IMPORT_COLUMNS} columnas: no parece un historial de movimientos.`)
  }
}
