// Worker del lector aislado: interpreta el PDF sin bloquear y se puede matar si se cuelga.
import * as pdfjsWorker from 'pdfjs-dist/legacy/build/pdf.worker.mjs'
import { extractPdf, PdfReadError } from './pdf'

// pdf.js usa este modulo en el mismo hilo en vez de intentar crear otro worker.
;(globalThis as unknown as { pdfjsWorker: unknown }).pdfjsWorker = pdfjsWorker

self.onmessage = async (event: MessageEvent<{ bytes: Uint8Array; port?: MessagePort }>) => {
  const { bytes, port } = event.data
  if (!port) return
  try {
    port.postMessage({ ok: true, data: { kind: 'pdf', items: await extractPdf(bytes) } })
  } catch (error) {
    port.postMessage({ ok: false, message: error instanceof PdfReadError ? error.message : 'No se pudo leer el PDF.' })
  }
}
