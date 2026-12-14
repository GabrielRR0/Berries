import { computed, ref } from 'vue'

// Instalar la app (PWA) en Android. Estado a nivel de modulo, igual que
// useOnlineStatus.ts: Chrome dispara "beforeinstallprompt" una sola vez y
// suele hacerlo ANTES de que Inicio se monte (p. ej. mientras se ve el login),
// asi que el listener se registra al importar el modulo (ver main.ts), no al
// montar la tarjeta.
const DISMISS_KEY = 'berry.installPrompt.dismissed'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

function readDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISS_KEY) === '1'
  } catch {
    return false
  }
}

function detectStandalone(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean }
  return window.matchMedia?.('(display-mode: standalone)').matches === true || nav.standalone === true
}

const deferredPrompt = ref<BeforeInstallPromptEvent | null>(null)
const isInstalled = ref(detectStandalone())
const isDismissed = ref(readDismissed())
const isAndroid = /android/i.test(navigator.userAgent)
// Evita que un doble toque abra dos veces el dialogo nativo.
const isInstalling = ref(false)

window.addEventListener('beforeinstallprompt', (event) => {
  // Sin esto Chrome muestra su mini-barra propia y el evento no se puede reusar.
  event.preventDefault()
  deferredPrompt.value = event as BeforeInstallPromptEvent
})

window.addEventListener('appinstalled', () => {
  isInstalled.value = true
  deferredPrompt.value = null
})

export function useInstallPrompt() {
  // Solo Android (o cualquier navegador que ofrezca el evento): si ya esta
  // instalada, abierta como app, o la persona la cerro, no se muestra.
  const canShow = computed(
    () => !isInstalled.value && !isDismissed.value && (isAndroid || deferredPrompt.value !== null),
  )
  // Con el evento guardado el boton instala de una; sin el (Chrome aun no lo
  // ofrece, o es otro navegador) solo se pueden mostrar los pasos manuales.
  const canPromptNatively = computed(() => deferredPrompt.value !== null)

  async function install(): Promise<void> {
    const prompt = deferredPrompt.value
    if (!prompt || isInstalling.value) return
    isInstalling.value = true
    try {
      await prompt.prompt()
      const { outcome } = await prompt.userChoice
      // El evento es de un solo uso: acepte o no, hay que soltarlo.
      deferredPrompt.value = null
      if (outcome === 'accepted') isInstalled.value = true
    } catch {
      deferredPrompt.value = null
    } finally {
      isInstalling.value = false
    }
  }

  function dismiss(): void {
    isDismissed.value = true
    try {
      localStorage.setItem(DISMISS_KEY, '1')
    } catch {
      // Sin storage solo se oculta en esta sesion.
    }
  }

  return { canShow, canPromptNatively, isInstalling, install, dismiss }
}
