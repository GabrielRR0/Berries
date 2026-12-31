import { afterEach, describe, expect, it, vi } from 'vitest'
import { watchSession } from '..'

describe('sesion vencida', () => {
  const original = window.fetch
  afterEach(() => (window.fetch = original))

  async function call(status: number, header: string | null) {
    const onExpired = vi.fn()
    window.fetch = vi.fn().mockResolvedValue({ status } as Response)
    watchSession(() => 'actual', onExpired)
    await window.fetch('/api/wallets', header ? { headers: { Authorization: header } } : {})
    return onExpired.mock.calls.length
  }

  it('avisa si el servidor rechaza la sesion actual', async () => {
    expect(await call(401, 'Bearer actual')).toBe(1)
  })

  it('no avisa en un login fallido, con una sesion vieja ni si todo va bien', async () => {
    expect(await call(401, null)).toBe(0)
    expect(await call(401, 'Bearer vieja')).toBe(0)
    expect(await call(200, 'Bearer actual')).toBe(0)
  })
})
