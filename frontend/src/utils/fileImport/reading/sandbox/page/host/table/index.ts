// XLSX y CSV a filas de texto. Corre dentro del lector aislado.
import { parseCsv } from './csv'
import { checkColumnCount, checkRowCount } from '../../../../../shared/limits'
import { readXlsxRows } from './xlsx'

// UTF-8, y si no lo es (Excel en Windows guarda en Latin-1) se relee asi.
function decodeText(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('windows-1252').decode(bytes)
  }
}

export async function extractTable(kind: 'xlsx' | 'csv', bytes: Uint8Array): Promise<string[][]> {
  const rows = kind === 'xlsx' ? await readXlsxRows(bytes) : parseCsv(decodeText(bytes))
  checkRowCount(rows.length)
  for (const row of rows) checkColumnCount(row.length)
  return rows
}
