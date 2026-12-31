// Huella de la fila para no importarla dos veces. Una orden P2P usa la MISMA huella que el
// registro desde capturas (ver screenshotScan/rowFingerprint.ts): una orden ya registrada desde
// una captura tambien se detecta al importar el archivo, y al reves.

// ---------- Importaciones ----------
import { normalizeForMatch } from '../../../../screenshotScan/textLines'
import type { ImportProfileId, ImportRow } from '../../../shared/types'

// ---------- Funciones ----------
export function isOrderNumber(reference: string | null): reference is string {
  return reference !== null && /^\d{10,}$/.test(reference)
}

function ledgerFingerprint(row: ImportRow): string | null {
  // La orden P2P del estado de cuenta es la misma del historial de ordenes: misma huella.
  if (isOrderNumber(row.reference)) return `p2p|${row.reference}`
  if (!row.stamp) return null
  return ['bledger', row.currency ?? '', row.kind, String(row.amount), row.stamp, normalizeForMatch(row.label)].join('|')
}

function sheetFingerprint(row: ImportRow): string | null {
  if (row.reference) return `file|ref|${row.currency ?? ''}|${row.reference}|${row.kind}`
  if (!row.occurredOn) return null
  return [
    'file',
    normalizeForMatch(row.walletName ?? row.currency ?? ''),
    row.kind,
    row.amount.toFixed(2),
    row.occurredOn,
    row.time ?? '',
    normalizeForMatch(row.label).replace(/\s+/g, ' ').trim(),
  ].join('|')
}

export function importFingerprint(row: ImportRow, profile: ImportProfileId): string | null {
  if (row.fingerprint) return row.fingerprint
  if (profile === 'binance_c2c') return isOrderNumber(row.reference) ? `p2p|${row.reference}` : null
  if (profile === 'binance_ledger') return ledgerFingerprint(row)
  return sheetFingerprint(row)
}
