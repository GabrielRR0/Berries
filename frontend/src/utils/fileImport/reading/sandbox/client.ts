// Abre el archivo dentro de un iframe sin mismo origen: no ve la sesion ni los datos de Berry y
// su CSP le niega la red. Se crea para cada archivo y se destruye al terminar o a los 20 s.
import { ImportFileError } from '../shared/errors'
import { SANDBOX_TIMEOUT_MS, SANDBOX_URL } from './shared/protocol'
import type { SandboxRequest } from './shared/protocol'

export function runInSandbox(request: SandboxRequest): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const frame = document.createElement('iframe')
    // Sin "allow-same-origin": es lo que la aisla. No agregarlo nunca.
    frame.setAttribute('sandbox', 'allow-scripts')
    frame.setAttribute('aria-hidden', 'true')
    frame.tabIndex = -1
    frame.style.display = 'none'
    frame.src = SANDBOX_URL

    const channel = new MessageChannel()
    let done = false
    const finish = () => {
      done = true
      clearTimeout(timer)
      channel.port1.close()
      frame.remove()
    }
    const fail = (message: string) => {
      if (done) return
      finish()
      reject(new ImportFileError(message))
    }
    const timer = setTimeout(() => fail('El archivo tardó demasiado en leerse y se canceló.'), SANDBOX_TIMEOUT_MS)
    let loads = 0
    frame.addEventListener('load', () => {
      // Una segunda carga significa que el lector navego a otra parte: se corta.
      if (++loads > 1) return fail('No se pudo leer el archivo.')
      channel.port1.onmessage = (event) => {
        if (done) return
        finish()
        resolve(event.data)
      }
      // El origen aislado es "null": no se puede nombrar. El puerto solo lo tiene este iframe.
      frame.contentWindow?.postMessage('connect', '*', [channel.port2])
      channel.port1.postMessage(request)
    })
    document.body.appendChild(frame)
  })
}
