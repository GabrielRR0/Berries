// Leer las filas de la tabla: cada una se ancla en su fecha.

// ---------- Importaciones ----------
import { parseLooseNumber } from '../../../shared/cells'
import type { PdfItem } from '../../../shared/types'
import { assignToAnchors, joinDescription, lineText, toLines } from '../shared/layout'
import type { Line } from '../shared/layout'
import type { BdvColumns, BdvMovement } from './shared/types'

// ---------- Constantes ----------
const DATE = /^\d{2}\/\d{2}\/\d{4}$/
const REFERENCE = /^\d{6,20}$/
const TABLE_TITLES = /^referencia descripci/i

// ---------- Funciones ----------
function findColumns(header: Line): BdvColumns {
  const columnX = (title: RegExp) => header.items.find((item) => title.test(item.text))?.x ?? 0
  return { description: columnX(/^descripci/i) - 2, date: columnX(/^fecha/i) - 25, mov: columnX(/^mov/i) - 2 }
}

function dateOf(line: Line, columns: BdvColumns): string | null {
  const found = line.items.find((item) => item.x >= columns.date && item.x < columns.mov && DATE.test(item.text))
  return found?.text ?? null
}

function readMovement(anchor: Line, columns: BdvColumns, description: PdfItem[] | undefined): BdvMovement {
  const tail = anchor.items.filter((item) => item.x >= columns.mov)
  const [debit = null, credit = null, balance = null] = tail.slice(1).map((item) => parseLooseNumber(item.text))
  return {
    date: dateOf(anchor, columns)!,
    mov: tail[0]?.text ?? '',
    debit,
    credit,
    balance,
    reference: anchor.items.find((item) => item.x < columns.description && REFERENCE.test(item.text))?.text ?? null,
    description: joinDescription(description),
  }
}

export function readBdvMovements(items: PdfItem[]): BdvMovement[] {
  const lines = toLines(items)
  const header = lines.find((line) => TABLE_TITLES.test(lineText(line.items)))!
  const columns = findColumns(header)
  const anchors = lines.filter((line) => line.y < header.y && dateOf(line, columns) !== null)
  const descriptionItems = items.filter((item) => item.x >= columns.description && item.x < columns.date && item.y < header.y - 2)
  const descriptions = assignToAnchors(anchors, descriptionItems, 9)
  return anchors.map((anchor) => readMovement(anchor, columns, descriptions.get(anchor)))
}
