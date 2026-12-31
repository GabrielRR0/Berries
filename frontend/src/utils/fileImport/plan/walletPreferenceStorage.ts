import { isImportGroupId } from './shared/importGroups'
import type { ImportGroupPreference } from './shared/importGroups'
import type { P2pWallets, WalletChoice } from './shared/types'

// Billeteras elegidas al importar, para que la proxima importacion ya las traiga: una por moneda
// (USDT -> Binance, VEF -> el banco, USD -> Zinli) y las del otro lado de las ordenes P2P que no
// dicen la moneda local (ventas -> bolivares, compras -> Zinli). HOY: localStorage del
// dispositivo, mismo patron que el banco de escaneo (ver docs/scan-bank-persistence.md); para
// llevarlo a la base de datos solo cambia este modulo. Los ids se validan contra las billeteras
// reales al usarlos (ver defaultWalletChoice / defaultP2pWallets): una billetera borrada se ignora.
// Tambien guarda que tipos de movimiento se activaron o desactivaron en "Qué importar".
const STORAGE_KEY = 'berry_import_wallets'

export interface ImportWalletPreference {
  byCurrency: WalletChoice
  p2p: Partial<P2pWallets>
  groups: ImportGroupPreference
}

const empty = (): ImportWalletPreference => ({ byCurrency: {}, p2p: {}, groups: {} })

function onlyGroupFlags(value: unknown): ImportGroupPreference {
  if (!value || typeof value !== 'object') return {}
  return Object.fromEntries(Object.entries(value).filter(([id, on]) => isImportGroupId(id) && typeof on === 'boolean'))
}

function onlyStrings(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object') return {}
  return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === 'string'))
}

export function loadImportWalletPreference(): ImportWalletPreference {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<ImportWalletPreference> | null
    if (!raw || typeof raw !== 'object') return empty()
    const p2p = onlyStrings(raw.p2p)
    return { byCurrency: onlyStrings(raw.byCurrency), p2p: { sellTo: p2p.sellTo, buyFrom: p2p.buyFrom }, groups: onlyGroupFlags(raw.groups) }
  } catch {
    return empty()
  }
}

export function saveImportWalletPreference(preference: ImportWalletPreference): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(preference))
  } catch {
    // Sin storage (modo privado, cuota): la eleccion sigue valiendo en esta importacion.
  }
}
