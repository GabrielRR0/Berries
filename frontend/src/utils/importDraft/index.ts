// ENTRADA del borrador de importacion: lo ya leido de un archivo, para seguir despues. Se guarda
// cifrado en este dispositivo (nunca el archivo), caduca a los 30 dias y se borra al cerrar sesion.

// ---------- Importaciones ----------
import type { BankId } from '../../composables/fileImport/useImportFlow'
import type { ParsedImport } from '../fileImport'
import { clearCache, readCache, writeCache } from '../offlineCache/secureCache'

// ---------- Interfaces y tipos ----------
export interface ImportDraft {
  savedAt: number
  bankId: BankId
  fileName: string
  parsed: ParsedImport
  // Montos escritos a mano: [id de fila, monto].
  manualAmounts: [string, number][]
}

// ---------- Constantes ----------
const STORAGE_KEY = 'berry.import.draft'
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000

// ---------- Funciones ----------
export function clearImportDraft() {
  clearCache(STORAGE_KEY)
}

// false = el navegador no pudo guardarlo (sin espacio o sin cifrado).
export async function saveImportDraft(draft: Omit<ImportDraft, 'savedAt'>): Promise<boolean> {
  const savedAt = Date.now()
  await writeCache<ImportDraft>(STORAGE_KEY, { ...draft, savedAt })
  // writeCache no avisa si falla: se comprueba leyendo.
  return (await readCache<ImportDraft>(STORAGE_KEY))?.savedAt === savedAt
}

export async function loadImportDraft(): Promise<ImportDraft | null> {
  const draft = await readCache<ImportDraft>(STORAGE_KEY)
  if (!draft) return null
  if (Date.now() - draft.savedAt <= MAX_AGE_MS) return draft
  clearImportDraft()
  return null
}
