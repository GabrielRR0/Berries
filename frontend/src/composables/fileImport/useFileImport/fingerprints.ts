// Huellas de las filas: con ellas el servidor sabe cuales ya conoce.

// ---------- Importaciones ----------
import { ImportFileError } from '../../../utils/fileImport'
import type { ParsedImport } from '../../../utils/fileImport'
import { rowFingerprints } from '../../../utils/fileImport/tray'
import type { RowKeys } from '../../../utils/fileImport/tray'
import { hashFingerprint } from '../../../utils/screenshotScan/rowFingerprint'

// ---------- Constantes ----------
const NO_HASH =
  'Este navegador no puede comprobar repetidos en esta conexión. Abre Berry desde su dirección https e inténtalo de nuevo.'

// ---------- Funciones ----------
export async function hashRows(parsed: ParsedImport): Promise<Map<string, RowKeys>> {
  const keys = new Map<string, RowKeys>()
  for (const row of parsed.rows) {
    const [key, ...alternates] = await Promise.all(rowFingerprints(row, parsed).map(hashFingerprint))
    // Sin huella el servidor no puede rechazar lo ya importado: importar dos veces duplicaria.
    if (!key) throw new ImportFileError(NO_HASH)
    keys.set(row.id, { key, alternates: alternates.filter((other): other is string => other !== null) })
  }
  return keys
}
