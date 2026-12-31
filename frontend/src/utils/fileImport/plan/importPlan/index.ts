// ENTRADA: de las filas leidas a lo que se registra.
// Empieza en planImport: ordena por fecha -> descarta lo que no va -> planea cada transferencia
// o movimiento.

// ---------- Importaciones ----------
import type { ImportRow } from '../../shared/types'
import { importSource } from './shared/detail'
import { planMovement } from './movement'
import { earlySkip, firstLinesById } from './skips'
import { planTransfer } from './transfer'
import type { PlanContext, PlanInput, PlannedRow } from '../shared/types'

// ---------- Funciones ----------
// Orden cronologico: las transferencias se registran de a una y cada una valida el saldo que
// dejaron las anteriores (como paso en la realidad).
function chronological(rows: ImportRow[]): ImportRow[] {
  return [...rows].sort((a, b) => (a.occurredAt ?? '').localeCompare(b.occurredAt ?? '') || a.line - b.line)
}

function createContext(input: PlanInput): PlanContext {
  return {
    input,
    source: importSource(input.parsed),
    walletById: new Map(input.wallets.map((wallet) => [wallet.id, wallet])),
    balances: new Map(input.wallets.map((wallet) => [wallet.id, wallet.balance])),
    firstLines: firstLinesById(input.parsed.rows),
  }
}

export function planImport(input: PlanInput): PlannedRow[] {
  const context = createContext(input)
  return chronological(input.parsed.rows).map((row) => {
    const skipped = earlySkip(row, context)
    if (skipped) return skipped
    return row.kind === 'transfer' ? planTransfer(row, context) : planMovement(row, context)
  })
}

// ---------- Lo que se usa desde fuera ----------
export { IMPORT_SOURCE, MAX_DETAIL_LENGTH, NO_CURRENCY } from './shared/constants'
export { importDetail, importSource } from './shared/detail'
export { importFingerprint } from './shared/fingerprint'
export { currenciesInUse, defaultP2pWallets, defaultWalletChoice, p2pSidesInUse } from './shared/wallets'
