// Enviar pedidos respetando el limite por minuto del servidor, y poder cortarlos.
// El backend admite 60 pedidos por minuto por cliente (ventana fija, ver rate_limits.py) y un
// historial P2P trae cerca de 100 transferencias, que van de a una. Ante un 429 se espera a la
// ventana siguiente y se reintenta el mismo pedido, sin contarlo como error.

// ---------- Importaciones ----------
import { ref } from 'vue'

// ---------- Constantes ----------
export const RATE_LIMIT_WAIT_MS = 20_000
const RATE_LIMIT_STATUS = 429
const RATE_LIMIT_RETRIES = 4

// ---------- Interfaces y tipos ----------
// Se salio de la pantalla durante una espera: el pedido no se envio.
export class ImportCancelledError extends Error {}

export type ImportRequests = ReturnType<typeof useImportRequests>

// ---------- Funciones ----------
export function statusOf(error: unknown): number | null {
  const status = (error as { status?: unknown } | null)?.status
  return typeof status === 'number' ? status : null
}

export function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback
}

export function chunks<T>(items: T[], size: number): T[][] {
  const out: T[][] = []
  for (let index = 0; index < items.length; index += size) out.push(items.slice(index, index + size))
  return out
}

export function useImportRequests() {
  // true mientras se espera por el limite de pedidos por minuto (la pantalla lo explica).
  const throttled = ref(false)
  let cancelled = false
  let wakeUp: (() => void) | null = null

  function pause(ms: number): Promise<void> {
    return new Promise((resolve) => {
      const timer = setTimeout(done, ms)
      function done() {
        clearTimeout(timer)
        wakeUp = null
        resolve()
      }
      wakeUp = done
    })
  }

  async function waitForNextWindow() {
    throttled.value = true
    try {
      await pause(RATE_LIMIT_WAIT_MS)
    } finally {
      throttled.value = false
    }
  }

  async function send<T>(request: () => Promise<T>): Promise<T> {
    for (let attempt = 0; ; attempt += 1) {
      if (cancelled) throw new ImportCancelledError()
      try {
        return await request()
      } catch (err) {
        if (statusOf(err) !== RATE_LIMIT_STATUS || attempt >= RATE_LIMIT_RETRIES) throw err
        await waitForNextWindow()
      }
    }
  }

  function cancel() {
    cancelled = true
    wakeUp?.()
  }

  return { throttled, send, cancel, isCancelled: () => cancelled }
}
