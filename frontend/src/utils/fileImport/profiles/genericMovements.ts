import { normalizeForMatch } from '../../screenshotScan/textLines'
import {
  berryCurrency,
  cellDateToIso,
  describeColumns,
  findColumn,
  normalizeHeader,
  parseDateCell,
  parseLooseNumber,
} from '../cells'
import type { ImportKind, ImportRow, ParsedImport } from '../types'

// Cualquier planilla de gastos e ingresos (la plantilla de Berry, un estado de cuenta del
// banco exportado, una hoja propia). Se reconocen las columnas por su encabezado; el resto
// de las columnas va al detalle de cada movimiento.
const COLUMNS = {
  date: ['fecha', 'date', 'fecha de operacion', 'fecha operacion', 'fecha valor', 'fecha y hora', 'dia'],
  time: ['hora', 'time'],
  amount: ['monto', 'importe', 'amount', 'valor', 'total'],
  debit: ['debe', 'cargo', 'cargos', 'debito', 'debitos', 'retiro', 'retiros', 'egreso', 'egresos', 'gasto', 'salida'],
  credit: ['haber', 'abono', 'abonos', 'credito', 'creditos', 'deposito', 'depositos', 'ingreso', 'ingresos', 'entrada'],
  type: ['tipo', 'type', 'movimiento', 'tipo de movimiento'],
  category: ['categoria', 'category', 'rubro'],
  description: ['descripcion', 'detalle', 'concepto', 'description', 'nota', 'glosa', 'motivo'],
  currency: ['moneda', 'currency', 'divisa'],
  wallet: ['billetera', 'cuenta', 'wallet', 'account'],
  reference: ['referencia', 'reference', 'ref', 'numero de operacion', 'numero de referencia', 'nro de referencia', 'id'],
} as const

type ColumnKey = keyof typeof COLUMNS

const INCOME_WORDS = /^(ingreso|income|abono|credito|deposito|entrada|cobro|recibido)/
const EXPENSE_WORDS = /^(gasto|egreso|expense|cargo|debito|retiro|salida|pago|compra)/
const TRANSFER_WORDS = /^(transferencia|transfer)/

export function isGenericHeader(headers: string[]): boolean {
  const has = (key: ColumnKey) => findColumn(headers, COLUMNS[key]) !== -1
  return has('date') && (has('amount') || has('debit') || has('credit'))
}

export const DEFAULT_CATEGORY: Record<'income' | 'expense', string> = {
  income: 'Otros ingresos',
  expense: 'Otros gastos',
}

export function parseGenericMovements(
  rows: string[][],
  headerIndex: number,
  context: { rowId: (line: number) => string },
): ParsedImport {
  const rawHeaders = rows[headerIndex]!
  const headers = rawHeaders.map(normalizeHeader)
  const col = Object.fromEntries(
    (Object.keys(COLUMNS) as ColumnKey[]).map((key) => [key, findColumn(headers, COLUMNS[key])]),
  ) as Record<ColumnKey, number>
  // Lo que tiene campo propio; el resto de las columnas va al detalle.
  const stored = new Set<number>(
    (['date', 'time', 'amount', 'debit', 'credit', 'type', 'category', 'description', 'currency'] as ColumnKey[])
      .map((key) => col[key])
      .filter((column) => column !== -1),
  )

  const parsed: ImportRow[] = []
  for (let index = headerIndex + 1; index < rows.length; index += 1) {
    const cells = rows[index]!
    if (cells.every((value) => value.trim() === '')) continue
    const cell = (key: ColumnKey) => (col[key] === -1 ? '' : (cells[col[key]] ?? '').trim())
    const line = index + 1

    const date = parseDateCell(cell('date'))
    if (date && !date.time && cell('time')) {
      const time = cell('time').match(/^(\d{1,2}):(\d{2})/)
      if (time && Number(time[1]) < 24 && Number(time[2]) < 60) date.time = `${time[1]!.padStart(2, '0')}:${time[2]}`
    }

    // Tipo: columna "tipo", o columnas separadas de cargo/abono, o el signo del monto.
    const typeWord = normalizeForMatch(cell('type'))
    const signed = parseLooseNumber(cell('amount'))
    const debit = parseLooseNumber(cell('debit'))
    const credit = parseLooseNumber(cell('credit'))
    let kind: ImportKind | null = null
    let amount: number | null = null
    if (TRANSFER_WORDS.test(typeWord)) kind = 'transfer'
    else if (INCOME_WORDS.test(typeWord)) kind = 'income'
    else if (EXPENSE_WORDS.test(typeWord)) kind = 'expense'

    if (signed !== null && signed !== 0) {
      amount = Math.abs(signed)
      kind ??= signed < 0 ? 'expense' : 'income'
    } else if (debit !== null && debit !== 0) {
      amount = Math.abs(debit)
      kind ??= 'expense'
    } else if (credit !== null && credit !== 0) {
      amount = Math.abs(credit)
      kind ??= 'income'
    }

    let skipReason: string | null = null
    if (amount === null) skipReason = 'La fila no trae un monto válido.'
    else if (!date) skipReason = 'La fila no trae una fecha válida.'
    else if (kind === 'transfer') {
      skipReason = 'Las transferencias de una planilla propia aún no se importan: regístrala desde Movimientos.'
    }

    const movementKind: 'income' | 'expense' = kind === 'income' ? 'income' : 'expense'
    const description = cell('description')
    const extra = describeColumns(rawHeaders, cells, stored)
    parsed.push({
      id: context.rowId(line),
      line,
      kind: kind ?? 'expense',
      label: description || (movementKind === 'income' ? 'Ingreso' : 'Gasto'),
      occurredAt: date ? cellDateToIso(date, null) : null,
      occurredOn: date?.date ?? null,
      time: date?.time ?? null,
      stamp: null,
      amount: amount ?? 0,
      fee: 0,
      convertedAmount: null,
      fromCurrency: null,
      toCurrency: null,
      currency: berryCurrency(cell('currency')),
      category: cell('category') || DEFAULT_CATEGORY[movementKind],
      walletName: cell('wallet') || null,
      reference: cell('reference') || null,
      detail: [description, ...extra].filter(Boolean).join(' · '),
      skipReason,
      notice: null,
      p2pSide: null,
      group: kind === 'income' ? 'income' : 'expense',
    })
  }
  return { profile: 'generic', title: 'Planilla de movimientos', rows: parsed }
}

// Plantilla que se ofrece para descargar: las columnas que se reconocen solas.
export const GENERIC_TEMPLATE_CSV = [
  'Fecha;Hora;Tipo;Monto;Moneda;Billetera;Categoría;Descripción;Referencia',
  '2026-12-01;09:30;Gasto;25,50;USD;;Comida;Almuerzo;',
  '2026-12-01;18:00;Ingreso;300;USD;;Sueldo;Pago quincena;A-102',
].join('\r\n')
