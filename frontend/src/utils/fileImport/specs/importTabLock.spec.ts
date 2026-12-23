import { afterEach, describe, expect, it, vi } from 'vitest'
import { runExclusiveImport } from '../importTabLock'

// Web Locks de mentira: un solo candado por nombre, como entre pestanas.
function fakeLocks() {
  const held = new Set<string>()
  return {
    request: async (name: string, _options: { ifAvailable: boolean }, callback: (lock: object | null) => Promise<void>) => {
      if (held.has(name)) return callback(null)
      held.add(name)
      try {
        await callback({ name })
      } finally {
        held.delete(name)
      }
    },
  }
}

describe('una importacion a la vez entre pestanas', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('la segunda importacion no empieza mientras la primera sigue', async () => {
    vi.stubGlobal('navigator', { locks: fakeLocks() })
    let release!: () => void
    const first = runExclusiveImport(() => new Promise<string>((resolve) => (release = () => resolve('primera'))))
    const second = await runExclusiveImport(async () => 'segunda')
    expect(second).toEqual({ ran: false })
    release()
    expect(await first).toEqual({ ran: true, value: 'primera' })
    // Terminada la primera, se puede volver a importar.
    expect(await runExclusiveImport(async () => 'tercera')).toEqual({ ran: true, value: 'tercera' })
  })

  it('sin Web Locks importa igual', async () => {
    vi.stubGlobal('navigator', {})
    expect(await runExclusiveImport(async () => 'ok')).toEqual({ ran: true, value: 'ok' })
  })
})
