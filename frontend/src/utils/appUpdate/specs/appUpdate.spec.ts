import { beforeEach, describe, expect, it, vi } from 'vitest'
import { isMissingFile, reloadOnce } from '..'

describe('recargar tras una version nueva', () => {
  const assign = vi.fn()

  beforeEach(() => {
    sessionStorage.clear()
    assign.mockReset()
    vi.stubGlobal('location', { assign, reload: vi.fn() })
  })

  it('reconoce el archivo que ya no existe y no otros errores', () => {
    expect(isMissingFile(new TypeError('Failed to fetch dynamically imported module: /assets/A-1.js'))).toBe(true)
    expect(isMissingFile(new Error('No se pudo guardar'))).toBe(false)
  })

  it('recarga una sola vez: si vuelve a fallar no entra en bucle', () => {
    reloadOnce('/cuentas')
    reloadOnce('/cuentas')

    expect(assign).toHaveBeenCalledTimes(1)
    expect(assign).toHaveBeenCalledWith('/cuentas')
  })
})
