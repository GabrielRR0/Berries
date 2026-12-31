// Un archivo ya leido que no se pudo enviar por falta de conexion: sus filas esperan cifradas
// en este dispositivo hasta que vuelva.

// ---------- Importaciones ----------
import type { TrayRowInput } from '../../services/imports/interfaces/imports.interface'
import { clearCache, clearCacheByPrefix, readCache, writeCache } from '../offlineCache/secureCache'

// ---------- Constantes ----------
const PREFIX = 'berry.import.outbox.'

// ---------- Funciones ----------
export function readOutbox(key: string): Promise<TrayRowInput[] | null> {
  return readCache<TrayRowInput[]>(key)
}

// Devuelve donde quedo, o null si no se pudo guardar (writeCache no avisa: se relee).
export async function saveOutbox(rows: TrayRowInput[]): Promise<string | null> {
  const key = `${PREFIX}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
  await writeCache(key, rows)
  const saved = await readOutbox(key)
  return saved?.length === rows.length ? key : null
}

export const clearOutbox = (key: string) => clearCache(key)
export const clearAllOutbox = () => clearCacheByPrefix(PREFIX)
