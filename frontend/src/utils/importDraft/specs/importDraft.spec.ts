import { beforeEach, describe, expect, it, vi } from 'vitest'
import { loadImportDraft, saveImportDraft } from '..'

const store = new Map<string, unknown>()
vi.mock('../../offlineCache/secureCache', () => ({
  writeCache: async (key: string, value: unknown) => void store.set(key, value),
  readCache: async (key: string) => store.get(key) ?? null,
  clearCache: (key: string) => void store.delete(key),
}))

const draft = { bankId: 'bdv' as const, fileName: 'a.pdf', parsed: { profile: 'generic' as const, title: 't', rows: [] }, manualAmounts: [] }

describe('borrador de importacion', () => {
  beforeEach(() => store.clear())

  it('se guarda y se recupera', async () => {
    expect(await saveImportDraft(draft)).toBe(true)
    expect((await loadImportDraft())?.fileName).toBe('a.pdf')
  })

  it('a los 30 dias se descarta', async () => {
    await saveImportDraft(draft)
    vi.useFakeTimers({ now: Date.now() + 31 * 24 * 60 * 60 * 1000 })
    try {
      expect(await loadImportDraft()).toBeNull()
      expect(store.size).toBe(0)
    } finally {
      vi.useRealTimers()
    }
  })
})
