// ---------- Importaciones ----------
import type { ImportGroupId } from '../../../../../shared/types'
import type { TableRecord } from '../../../shared/table'

// ---------- Interfaces y tipos ----------
export type LedgerColumn = 'userId' | 'time' | 'account' | 'operation' | 'coin' | 'change' | 'remark'

// Una fila del estado de cuenta ya leida.
export interface LedgerEntry {
  record: TableRecord<LedgerColumn>
  operation: string
  // La operacion en minusculas y sin tildes, para compararla.
  kind: string
  coin: string | null
  change: number | null
  stamp: string
  remark: string
}

// Que es una fila: su tipo, como se llama y si se salta.
export interface Classified {
  group: ImportGroupId
  label: string
  category: string
  notice: string | null
  skipReason: string | null
}

export interface LedgerMovement {
  entry: LedgerEntry
  change: number | null
  // Las filas que se unieron, cuando son varias (van al detalle).
  parts: LedgerEntry[] | null
}
