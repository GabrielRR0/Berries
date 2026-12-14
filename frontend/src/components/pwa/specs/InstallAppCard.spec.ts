import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'

// Se usa el composable real (estado a nivel de modulo): cada test pide su
// propia instancia fresca y simula a Chrome disparando los eventos.
async function mountCard() {
  vi.resetModules()
  localStorage.clear()
  const { default: InstallAppCard } = await import('../InstallAppCard.vue')
  const { useInstallPrompt } = await import('../../../composables/pwa/useInstallPrompt')
  const wrapper = mount(InstallAppCard, { global: { directives: { press: {} } } })
  return { wrapper, state: useInstallPrompt() }
}

function offerNativePrompt() {
  const event = new Event('beforeinstallprompt', { cancelable: true }) as Event & {
    prompt: ReturnType<typeof vi.fn>
    userChoice: Promise<{ outcome: string }>
  }
  event.prompt = vi.fn().mockResolvedValue(undefined)
  event.userChoice = Promise.resolve({ outcome: 'accepted' })
  window.dispatchEvent(event)
  return event
}

describe('InstallAppCard', () => {
  beforeEach(() => {
    window.matchMedia = vi.fn().mockReturnValue({ matches: false }) as unknown as typeof window.matchMedia
  })

  it('sin evento nativo el boton despliega los pasos de Android', async () => {
    const { wrapper } = await mountCard()
    expect(wrapper.find('.install-steps').exists()).toBe(false)

    await wrapper.find('.install-button').trigger('click')

    expect(wrapper.find('.install-steps').text()).toContain('Instalar aplicación')
  })

  it('con evento nativo el boton instala de una, sin desplegar pasos', async () => {
    const { wrapper } = await mountCard()
    const event = offerNativePrompt()
    await wrapper.vm.$nextTick()

    expect(wrapper.find('.install-button').text()).toBe('Instalar app')
    await wrapper.find('.install-button').trigger('click')

    expect(event.prompt).toHaveBeenCalledTimes(1)
    expect(wrapper.find('.install-steps').exists()).toBe(false)
  })

  it('la X recuerda que se cerro', async () => {
    const { wrapper, state } = await mountCard()

    await wrapper.find('.install-close').trigger('click')

    expect(state.canShow.value).toBe(false)
    expect(localStorage.getItem('berry.installPrompt.dismissed')).toBe('1')
  })
})
