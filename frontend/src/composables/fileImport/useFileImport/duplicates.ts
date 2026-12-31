// Huellas de las filas y cuales ya estan registradas en Berry.

// ---------- Importaciones ----------
import { checkDuplicates } from '../../../services/transactions/transactions.service'
import { ImportFileError, importFingerprint } from '../../../utils/fileImport'
import type { ParsedImport } from '../../../utils/fileImport'
import { hashFingerprint } from '../../../utils/screenshotScan/rowFingerprint'
import { chunks } from './shared/requests'
import type { ImportRequests } from './shared/requests'

// ---------- Constantes ----------
// El backend admite hasta 300 claves por consulta de duplicados.
const DUPLICATE_CHECK_SIZE = 300
const NO_HASH =
  'Este navegador no puede comprobar repetidos en esta conexión. Abre Berry desde su dirección https e inténtalo de nuevo.'

// ---------- Interfaces y tipos ----------
interface Fingerprints {
  // id de fila -> huella con la que se registra.
  keys: Map<string, string>
  // id de fila -> otras huellas con las que pudo registrarse antes (desde una captura).
  alternates: Map<string, string[]>
}

// ---------- Funciones ----------
async function hashRows(parsed: ParsedImport): Promise<Fingerprints> {
  const keys = new Map<string, string>()
  const alternates = new Map<string, string[]>()
  for (const row of parsed.rows) {
    const raw = importFingerprint(row, parsed.profile)
    if (!raw) continue
    const hash = await hashFingerprint(raw)
    // Sin huella el servidor no puede rechazar lo ya importado: importar dos veces duplicaria.
    if (!hash) throw new ImportFileError(NO_HASH)
    keys.set(row.id, hash)
    const others = await Promise.all((row.alternateFingerprints ?? []).map(hashFingerprint))
    alternates.set(row.id, others.filter((other): other is string => other !== null))
  }
  return { keys, alternates }
}

async function registeredRows({ keys, alternates }: Fingerprints, requests: ImportRequests): Promise<Set<string>> {
  const existing = new Set<string>()
  const all = new Set([...keys.values(), ...[...alternates.values()].flat()])
  for (const batch of chunks([...all], DUPLICATE_CHECK_SIZE)) {
    for (const key of await requests.send(() => checkDuplicates(batch, { strict: true }))) existing.add(key)
  }
  const rowIds = new Set<string>()
  for (const [rowId, key] of keys) if (existing.has(key)) rowIds.add(rowId)
  for (const [rowId, others] of alternates) if (others.some((key) => existing.has(key))) rowIds.add(rowId)
  return rowIds
}

export async function findDuplicates(parsed: ParsedImport, requests: ImportRequests) {
  const fingerprints = await hashRows(parsed)
  return { keys: fingerprints.keys, registered: await registeredRows(fingerprints, requests) }
}
