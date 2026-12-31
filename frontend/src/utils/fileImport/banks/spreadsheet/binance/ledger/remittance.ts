// Una remesa P2P son dos filas a la misma hora (sale X, vuelve X menos la comision): se unen en
// una sola, por la diferencia.

// ---------- Importaciones ----------
import { P2P_REMITTANCE } from './shared/patterns'
import type { LedgerEntry, LedgerMovement } from './shared/types'

// ---------- Interfaces y tipos ----------
// ---------- Funciones ----------
const round8 = (value: number) => Math.round(value * 1e8) / 1e8
const groupKey = (entry: LedgerEntry) => `${entry.stamp}|${entry.coin}`

function netChange(parts: LedgerEntry[]): number | null {
  if (parts.some((part) => part.change === null)) return null
  return round8(parts.reduce((sum, part) => sum + part.change!, 0))
}

export function mergeRemittances(entries: LedgerEntry[]): LedgerMovement[] {
  const groups = new Map<string, LedgerEntry[]>()
  for (const entry of entries) {
    if (P2P_REMITTANCE.test(entry.kind)) groups.set(groupKey(entry), [...(groups.get(groupKey(entry)) ?? []), entry])
  }
  return entries.flatMap((entry): LedgerMovement[] => {
    if (!P2P_REMITTANCE.test(entry.kind)) return [{ entry, change: entry.change, parts: null }]
    const parts = groups.get(groupKey(entry))!
    // Solo la primera fila del grupo representa la remesa.
    return parts[0] === entry ? [{ entry, change: netChange(parts), parts }] : []
  })
}

