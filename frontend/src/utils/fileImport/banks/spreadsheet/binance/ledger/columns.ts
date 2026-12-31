// Encabezados en espanol o ingles (el export en ingles los escribe "User_ID", "UTC_Time", "Coin"...).

// ---------- Importaciones ----------
import type { ColumnAliases } from '../../shared/table'
import type { LedgerColumn } from './shared/types'

// ---------- Constantes ----------
export const LEDGER_COLUMNS: ColumnAliases<LedgerColumn> = {
  userId: ['id de usuario', 'user id'],
  time: ['tiempo', 'utc time', 'time', 'fecha'],
  account: ['cuenta', 'account'],
  operation: ['operacion', 'operation'],
  coin: ['moneda', 'coin'],
  change: ['cambio', 'change'],
  remark: ['observacion', 'remark'],
}

export const LEDGER_REQUIRED: LedgerColumn[] = ['time', 'operation', 'coin', 'change']
