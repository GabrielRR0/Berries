import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { TrayRowInput } from '../../../services/imports/interfaces/imports.interface'
import { clearAllOutbox, readOutbox, saveOutbox } from '..'

const stored = new Map<string, unknown>()
let fails = false
vi.mock('../../offlineCache/secureCache', () => ({
  writeCache: async (key: string, value: unknown) => void (fails || stored.set(key, value)),
  readCache: async (key: string) => stored.get(key) ?? null,
  clearCache: (key: string) => stored.delete(key),
  clearCacheByPrefix: () => stored.clear(),
}))

const ROWS = [{ label: 'Pago' } as TrayRowInput]

describe('archivo sin enviar', () => {
  beforeEach(() => {
    stored.clear()
    fails = false
  })

  it('guarda las filas y las devuelve', async () => {
    const key = await saveOutbox(ROWS)
    expect(await readOutbox(key!)).toEqual(ROWS)
    clearAllOutbox()
    expect(await readOutbox(key!)).toBeNull()
  })

  it('si no se pudo guardar lo dice en vez de darlo por hecho', async () => {
    fails = true
    expect(await saveOutbox(ROWS)).toBeNull()
  })
})
