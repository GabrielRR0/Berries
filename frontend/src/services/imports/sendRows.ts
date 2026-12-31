// Enviar las filas de un archivo, por tandas.

// ---------- Importaciones ----------
import { sendBatch } from './imports.service'
import type { BatchResult, TrayRowInput } from './interfaces/imports.interface'

// ---------- Constantes ----------
// El backend admite hasta 500 filas por envio.
const BATCH_SIZE = 500

// ---------- Funciones ----------
export async function sendRows(source: string, rows: TrayRowInput[]): Promise<BatchResult> {
  const total: BatchResult = { added: 0, alreadyKnown: 0, tray: { items: [], batches: [] } }
  for (let start = 0; start < rows.length; start += BATCH_SIZE) {
    const result = await sendBatch(source, rows.slice(start, start + BATCH_SIZE))
    total.added += result.added
    total.alreadyKnown += result.alreadyKnown
    total.tray = result.tray
  }
  return total
}
