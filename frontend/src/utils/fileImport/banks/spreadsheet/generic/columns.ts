// ---------- Importaciones ----------
import type { ColumnAliases } from '../shared/table'
import type { GenericColumn } from './shared/types'

// ---------- Constantes ----------
export const GENERIC_COLUMNS: ColumnAliases<GenericColumn> = {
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
}

// Columnas con campo propio; el resto va al detalle.
export const STORED_COLUMNS: GenericColumn[] = ['date', 'time', 'amount', 'debit', 'credit', 'type', 'category', 'description', 'currency']

