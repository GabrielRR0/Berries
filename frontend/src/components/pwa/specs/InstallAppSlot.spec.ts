import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'

const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/120 Mobile'

async function mountSlot(props: { show?: boolean } = {}) {
  vi.resetModules()
  localStorage.clear()
  Object.defineProperty(window.navigator, 'userAgent', { configurable: true, value: ANDROID })
  window.matchMedia = vi.fn().mockReturnValue({ matches: false }) as unknown as typeof window.matchMedia
  const { default: InstallAppSlot } = await import('../InstallAppSlot.vue')
  return mount(InstallAppSlot, { props, attrs: { class: 'auth-install' }, global: { directives: { press: {} } } })
}

describe('InstallAppSlot (Inicio, Login y Registro)', () => {
  beforeEach(() => vi.resetModules())

  it('muestra la tarjeta en Android y le pasa la clase de la pantalla', async () => {
    const wrapper = await mountSlot()
    expect(wrapper.find('.install-card.auth-install').exists()).toBe(true)
  })

  it('show=false la oculta (registro: solo el paso 1)', async () => {
    const wrapper = await mountSlot({ show: false })
    expect(wrapper.find('.install-card').exists()).toBe(false)
  })
})
