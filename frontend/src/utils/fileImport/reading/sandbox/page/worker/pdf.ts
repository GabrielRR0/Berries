// PDF a trozos de texto con posicion. Solo texto: no se dibuja nada, ni se ejecutan scripts,
// ni se abren enlaces o adjuntos. Corre en un worker dentro del lector aislado.
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { MAX_PDF_ITEMS, MAX_PDF_PAGES, MAX_PDF_TEXT } from '../../shared/protocol'
import type { PdfItem } from '../../../../shared/types'

export class PdfReadError extends Error {}

export async function extractPdf(bytes: Uint8Array): Promise<PdfItem[]> {
  const task = getDocument({
    data: bytes,
    disableFontFace: true,
    useSystemFonts: false,
    useWorkerFetch: false,
    useWasm: false,
    enableXfa: false,
    stopAtErrors: true,
    verbosity: 0,
  })
  try {
    const doc = await task.promise.catch((error: { name?: string }) => {
      throw new PdfReadError(
        error?.name === 'PasswordException'
          ? 'El PDF tiene contraseña. Descárgalo sin contraseña desde tu banco.'
          : 'El PDF está dañado o no se puede leer.',
      )
    })
    if (doc.numPages > MAX_PDF_PAGES) throw new PdfReadError(`El PDF tiene más de ${MAX_PDF_PAGES} páginas. Descarga un período más corto.`)

    const items: PdfItem[] = []
    let length = 0
    for (let page = 1; page <= doc.numPages; page += 1) {
      const content = await (await doc.getPage(page)).getTextContent()
      for (const item of content.items) {
        if (!('str' in item) || item.str.trim() === '') continue
        length += item.str.length
        if (items.length >= MAX_PDF_ITEMS || length > MAX_PDF_TEXT) throw new PdfReadError('El PDF trae demasiado texto para ser un estado de cuenta.')
        items.push({ page, x: item.transform[4] as number, y: item.transform[5] as number, width: item.width, text: item.str })
      }
    }
    if (items.length === 0) throw new PdfReadError('El PDF no trae texto (parece escaneado). Descarga el original desde tu banco.')
    return items
  } finally {
    await task.destroy()
  }
}
