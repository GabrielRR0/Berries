// Despues de publicar una version nueva, una pestaña abierta pide archivos que ya no existen y la
// pantalla queda a medias. En ese caso se vuelve a cargar, una sola vez.

// ---------- Importaciones ----------
import type { Router } from 'vue-router'

// ---------- Constantes ----------
const RELOADED_AT_KEY = 'berry_reloaded_at'
// Si tras recargar vuelve a fallar, no es la version: no se entra en un bucle.
const AGAIN_AFTER_MS = 10_000
const MISSING_FILE = /dynamically imported module|importing a module script failed|unable to preload|module script/i

// ---------- Funciones ----------
export const isMissingFile = (error: unknown) => error instanceof Error && MISSING_FILE.test(error.message)

// `url`: a donde iba el usuario; sin ella se recarga donde esta.
export function reloadOnce(url?: string): void {
  // Sin conexion, recargar dejaria la pantalla en blanco.
  if (!navigator.onLine) return
  if (Date.now() - Number(sessionStorage.getItem(RELOADED_AT_KEY)) < AGAIN_AFTER_MS) return
  sessionStorage.setItem(RELOADED_AT_KEY, String(Date.now()))
  if (url) window.location.assign(url)
  else window.location.reload()
}

export function recoverFromUpdate(router: Router): void {
  router.onError((error, to) => {
    if (isMissingFile(error)) reloadOnce(to.fullPath)
  })
  // Se espera un instante: si era una navegacion, gana la de arriba, que sabe a donde iba.
  window.addEventListener('vite:preloadError', () => setTimeout(() => reloadOnce()))
}
