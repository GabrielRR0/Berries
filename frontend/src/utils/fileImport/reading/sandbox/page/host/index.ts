// Pagina del lector aislado (import-sandbox.html): sin sesion, sin almacenamiento y sin red.
import workerCode from 'virtual:import-worker'
import { ImportFileError } from '../../../shared/errors'
import { TableTooLargeError } from '../../../../shared/limits'
import { ZipError } from '../../../shared/errors'
import { extractTable } from './table'
import type { SandboxReply, SandboxRequest } from '../../shared/protocol'

function readPdf(bytes: Uint8Array): Promise<SandboxReply> {
  return new Promise((resolve) => {
    const worker = new Worker(URL.createObjectURL(new Blob([workerCode], { type: 'text/javascript' })))
    // La respuesta llega por un canal propio: pdf.js envia sus mensajes por el del worker.
    const channel = new MessageChannel()
    const finish = (reply: SandboxReply) => {
      worker.terminate()
      resolve(reply)
    }
    channel.port1.onmessage = (event: MessageEvent<SandboxReply>) => finish(event.data)
    worker.onerror = () => finish({ ok: false, message: 'No se pudo leer el PDF.' })
    worker.postMessage({ bytes, port: channel.port2 }, [channel.port2, bytes.buffer])
  })
}

async function read({ kind, bytes }: SandboxRequest): Promise<SandboxReply> {
  try {
    if (kind === 'pdf') return await readPdf(bytes)
    return { ok: true, data: { kind: 'table', rows: await extractTable(kind, bytes) } }
  } catch (error) {
    // Solo los mensajes escritos por Berry salen de aqui.
    const known = error instanceof ZipError || error instanceof TableTooLargeError || error instanceof ImportFileError
    return { ok: false, message: known ? error.message : 'No se pudo leer el archivo.' }
  }
}

window.addEventListener('message', function connect(event: MessageEvent) {
  if (event.source !== window.parent || !event.ports[0]) return
  window.removeEventListener('message', connect)
  const port = event.ports[0]
  port.onmessage = async (message: MessageEvent<SandboxRequest>) => port.postMessage(await read(message.data))
})
