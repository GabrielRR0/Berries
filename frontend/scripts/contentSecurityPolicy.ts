// Politica de contenido (CSP) de la app: el navegador solo ejecuta y contacta lo que esta en
// esta lista. Se agrega a index.html al compilar; en desarrollo no, porque Vite usa scripts
// en linea. El lector de archivos (import-sandbox.html) tiene la suya, mas estricta.

// ---------- Importaciones ----------
import type { Plugin } from 'vite'

// ---------- Constantes ----------
const GOOGLE = 'https://accounts.google.com/gsi/'
const TURNSTILE = 'https://challenges.cloudflare.com'
// De aqui baja Tesseract (leer capturas) su motor y sus idiomas.
const TESSERACT = 'https://cdn.jsdelivr.net'

// ---------- Funciones ----------
// `apiOrigin`: solo si la API vive en otro dominio (VITE_API_BASE_URL).
export function buildPolicy(apiOrigin: string | null): string {
  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    'script-src': ["'self'", "'wasm-unsafe-eval'", 'blob:', `${GOOGLE}client`, TURNSTILE, TESSERACT],
    'worker-src': ["'self'", 'blob:'],
    'connect-src': ["'self'", 'blob:', 'data:', GOOGLE, TESSERACT, ...(apiOrigin ? [apiOrigin] : [])],
    'style-src': ["'self'", "'unsafe-inline'", `${GOOGLE}style`],
    'img-src': ["'self'", 'blob:', 'data:'],
    'font-src': ["'self'", 'data:'],
    'media-src': ["'self'", 'blob:'],
    // Tambien impide que el lector aislado navegue a otro sitio para sacar datos.
    'frame-src': ["'self'", GOOGLE, TURNSTILE],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
  }
  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(' ')}`)
    .join('; ')
}

const originOf = (url: string | undefined) => (url && /^https?:\/\//.test(url) ? new URL(url).origin : null)

export function contentSecurityPolicy(): Plugin {
  let apiOrigin: string | null = null
  return {
    name: 'content-security-policy',
    apply: 'build',
    configResolved: (config) => {
      apiOrigin = originOf(config.env.VITE_API_BASE_URL)
    },
    transformIndexHtml: () => [
      { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: buildPolicy(apiOrigin) }, injectTo: 'head-prepend' },
    ],
  }
}
