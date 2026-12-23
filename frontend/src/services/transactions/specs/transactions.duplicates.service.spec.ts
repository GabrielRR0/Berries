import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '../../../stores/auth.store'
import { checkDuplicates, TransactionsApiError } from '../transactions.service'

function response(status: number, body: unknown): Response {
  return { ok: status < 400, status, json: async () => body } as unknown as Response
}

describe('transactions.service - consulta de repetidos', () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    setActivePinia(createPinia())
    useAuthStore().token = 'jwt-token'
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => vi.unstubAllGlobals())

  it('en capturas una falla no bloquea: se sigue sin avisar de repetidos', async () => {
    fetchMock.mockResolvedValueOnce(response(500, { detail: 'boom' }))
    await expect(checkDuplicates(['k'.repeat(64)])).resolves.toEqual(new Set())
  })

  it('al importar un archivo la falla se lanza con su estado (un 429 se puede reintentar)', async () => {
    fetchMock.mockResolvedValueOnce(response(429, { detail: 'Demasiadas solicitudes' }))
    await expect(checkDuplicates(['k'.repeat(64)], { strict: true })).rejects.toMatchObject({ status: 429 })
  })

  it('al importar un archivo una red caida tambien se informa, con un mensaje claro', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    const error = await checkDuplicates(['k'.repeat(64)], { strict: true }).catch((err: unknown) => err)
    expect(error).toBeInstanceOf(TransactionsApiError)
    expect((error as Error).message).toMatch(/revisa tu conexión/)
  })
})
