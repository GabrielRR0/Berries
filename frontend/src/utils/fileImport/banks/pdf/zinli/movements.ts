// Leer las filas de la tabla: cada una se ancla en su fecha.

// ---------- Importaciones ----------
import { parseLooseNumber } from '../../../shared/cells'
import type { PdfItem } from '../../../shared/types'
import { assignToAnchors, joinDescription, lineText } from '../shared/layout'
import type { Line } from '../shared/layout'
import { ZINLI_HEADER } from './shared/header'
import type { ZinliColumns, ZinliMovement } from './shared/types'

// ---------- Constantes ----------
const DATE = /^\d{2}\/\d{2}\/\d{4}$/
const REFERENCE = /^\d{6,20}$/

// ---------- Funciones ----------
function findColumns(header: Line): ZinliColumns {
  const columnX = (title: RegExp) => header.items.find((item) => title.test(item.text))?.x ?? 0
  return {
    reason: columnX(/^motivo/i) - 30,
    description: columnX(/^descripci/i) - 75,
    reference: columnX(/^referencia/i) - 50,
    amount: columnX(/^monto/i) - 25,
  }
}

// Los titulos estan en la primera pagina y a veces se repiten: la tabla va debajo de ellos.
function tableArea(lines: Line[], header: Line) {
  const top = new Map<number, number>()
  for (const line of lines) if (ZINLI_HEADER.test(lineText(line.items))) top.set(line.page, line.y)
  return (item: { page: number; y: number }) => item.y < (top.get(item.page) ?? header.y)
}

function readMovement(anchor: Line, columns: ZinliColumns, description: PdfItem[] | undefined): ZinliMovement {
  const between = (from: number, to: number) => anchor.items.filter((item) => item.x >= from && item.x < to)
  return {
    date: anchor.items.find((item) => item.x < columns.reason && DATE.test(item.text))!.text,
    reason: lineText(between(columns.reason, columns.description)),
    description: joinDescription(description),
    reference: between(columns.reference, columns.amount).find((item) => REFERENCE.test(item.text))?.text ?? null,
    signed: parseLooseNumber(lineText(between(columns.amount, Number.POSITIVE_INFINITY))),
  }
}

export function readZinliMovements(items: PdfItem[], lines: Line[]): ZinliMovement[] {
  const header = lines.find((line) => ZINLI_HEADER.test(lineText(line.items)))!
  const columns = findColumns(header)
  const inTable = tableArea(lines, header)
  const anchors = lines.filter((line) => inTable(line) && line.items.some((item) => item.x < columns.reason && DATE.test(item.text)))
  const descriptionItems = items.filter((item) => inTable(item) && item.x >= columns.description && item.x < columns.reference)
  const descriptions = assignToAnchors(anchors, descriptionItems, 12)
  return anchors.map((anchor) => readMovement(anchor, columns, descriptions.get(anchor)))
}
