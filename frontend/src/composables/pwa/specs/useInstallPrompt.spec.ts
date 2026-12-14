import { beforeEach, describe, expect, it, vi } from 'vitest'

function setUserAgent(ua: string) {
  Object.defineProperty(window.navigator, 'userAgent', { configurable: true, value: ua })
}
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/120 Mobile'
const DESKTOP = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120'

function fakePromptEvent(outcome: 'accepted' | 'dismissed') {
  const event = new Event('beforeinstallprompt', { cancelable: true }) as Event & {
    prompt: ReturnType<typeof vi.fn>
    userChoice: Promise<{ outcome: string }>
  }
  event.prompt = vi.fn().mockResolvedValue(undefined)
  event.userChoice = Promise.resolve({ outcome })
  return event
}

// Estado a nivel de modulo: cada test pide su propia instancia fresca.
async function load(ua = ANDROID) {
  vi.resetModules()
  localStorage.clear()
  setUserAgent(ua)
  const mod = await import('../useInstallPrompt')
  return mod.useInstallPrompt()
}

describe('useInstallPrompt', () => {
  beforeEach(() => {
    window.matchMedia = vi.fn().mockReturnValue({ matches: false }) as unknown as typeof window.matchMedia
  })

  it('en Android se muestra aunque Chrome aun no haya ofrecido el evento', async () => {
    const { canShow, canPromptNatively } = await load()
    expect(canShow.value).toBe(true)
    expect(canPromptNatively.value).toBe(false)
  })

  it('fuera de Android no se muestra sin el evento nativo', async () => {
    const { canShow } = await load(DESKTOP)
    expect(canShow.value).toBe(false)
  })

  it('guarda el evento (preventDefault) y install() abre el dialogo nativo una vez', async () => {
    const { canPromptNatively, install } = await load()
    const event = fakePromptEvent('accepted')

    window.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
    expect(canPromptNatively.value).toBe(true)

    await Promise.all([install(), install()])

    expect(event.prompt).toHaveBeenCalledTimes(1)
  })

  it('al aceptar se oculta; al rechazar suelta el evento pero sigue mostrando los pasos', async () => {
    const accepted = await load()
    window.dispatchEvent(fakePromptEvent('accepted'))
    await accepted.install()
    expect(accepted.canShow.value).toBe(false)

    const rejected = await load()
    window.dispatchEvent(fakePromptEvent('dismissed'))
    await rejected.install()
    expect(rejected.canPromptNatively.value).toBe(false)
    expect(rejected.canShow.value).toBe(true)
  })

  it('"appinstalled" la oculta', async () => {
    const { canShow } = await load()
    window.dispatchEvent(new Event('appinstalled'))
    expect(canShow.value).toBe(false)
  })

  it('no se muestra si ya corre como app instalada', async () => {
    vi.resetModules()
    setUserAgent(ANDROID)
    window.matchMedia = vi.fn().mockReturnValue({ matches: true }) as unknown as typeof window.matchMedia
    const { useInstallPrompt } = await import('../useInstallPrompt')
    expect(useInstallPrompt().canShow.value).toBe(false)
  })

  it('cerrar la tarjeta lo recuerda entre visitas', async () => {
    const first = await load()
    first.dismiss()
    expect(first.canShow.value).toBe(false)

    vi.resetModules()
    const { useInstallPrompt } = await import('../useInstallPrompt')
    expect(useInstallPrompt().canShow.value).toBe(false)
  })
})
