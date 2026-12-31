import { checkColumnCount, checkRowCount } from '../../../../../../shared/limits'
import { readZipEntries } from './unzip'
import { ZipError } from '../../../../../shared/errors'

// Filas de la primera hoja de un .xlsx como texto, con cada celda en su columna (las celdas
// vacias quedan como ''). Lee textos compartidos, textos en linea y numeros tal como estan
// guardados (una fecha de Excel llega como su numero de serie: ver parseDateCell).

const MAIN_NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const REL_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'

function parseXml(bytes: Uint8Array | undefined, what: string): Document {
  if (!bytes) throw new ZipError(`Al archivo .xlsx le falta ${what}.`)
  const text = new TextDecoder().decode(bytes)
  // Excel nunca escribe un DOCTYPE: si hay uno, puede declarar entidades que se expanden sin fin.
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw new ZipError('El archivo .xlsx no es válido.')
  const doc = new DOMParser().parseFromString(text, 'application/xml')
  if (doc.getElementsByTagName('parsererror').length > 0) throw new ZipError('El archivo .xlsx está dañado.')
  return doc
}

function textOf(element: Element): string {
  // Un texto con formato mixto viene partido en varios <t>; se ignoran las guias fonéticas (<rPh>).
  return Array.from(element.getElementsByTagNameNS(MAIN_NS, 't'))
    .filter((t) => t.parentElement?.localName !== 'rPh')
    .map((t) => t.textContent ?? '')
    .join('')
}

// "C12" -> 2 (columna en base 0).
function columnIndex(ref: string): number {
  const letters = ref.match(/^[A-Z]+/)?.[0] ?? ''
  let index = 0
  for (const letter of letters) index = index * 26 + (letter.charCodeAt(0) - 64)
  return index - 1
}

function resolvePath(target: string): string {
  if (target.startsWith('/')) return target.slice(1)
  return `xl/${target}`.replace(/\/[^/]+\/\.\.\//g, '/')
}

export async function readXlsxRows(bytes: Uint8Array): Promise<string[][]> {
  const files = await readZipEntries(bytes, (name) => name.startsWith('xl/') && (name.endsWith('.xml') || name.endsWith('.rels')))

  const workbook = parseXml(files.get('xl/workbook.xml'), 'el libro')
  const firstSheet = workbook.getElementsByTagNameNS(MAIN_NS, 'sheet')[0]
  const relId = firstSheet?.getAttributeNS(REL_NS, 'id') ?? firstSheet?.getAttribute('r:id')
  let sheetPath = 'xl/worksheets/sheet1.xml'
  const rels = files.get('xl/_rels/workbook.xml.rels')
  if (relId && rels) {
    const rel = Array.from(parseXml(rels, 'las relaciones').getElementsByTagName('Relationship')).find(
      (item) => item.getAttribute('Id') === relId,
    )
    const target = rel?.getAttribute('Target')
    if (target) sheetPath = resolvePath(target)
  }

  const shared: string[] = []
  const sharedBytes = files.get('xl/sharedStrings.xml')
  if (sharedBytes) {
    for (const item of Array.from(parseXml(sharedBytes, 'los textos').getElementsByTagNameNS(MAIN_NS, 'si'))) {
      shared.push(textOf(item))
    }
  }

  const sheet = parseXml(files.get(sheetPath), 'la hoja')
  const rows: string[][] = []
  for (const rowElement of Array.from(sheet.getElementsByTagNameNS(MAIN_NS, 'row'))) {
    const rowNumber = Number(rowElement.getAttribute('r')) || rows.length + 1
    checkRowCount(rowNumber)
    const cells: string[] = []
    let nextColumn = 0
    for (const cell of Array.from(rowElement.getElementsByTagNameNS(MAIN_NS, 'c'))) {
      const ref = cell.getAttribute('r')
      const column = ref ? columnIndex(ref) : nextColumn
      if (column < 0) throw new ZipError('El archivo .xlsx está dañado.')
      checkColumnCount(column + 1)
      nextColumn = column + 1
      const type = cell.getAttribute('t')
      const raw = cell.getElementsByTagNameNS(MAIN_NS, 'v')[0]?.textContent ?? ''
      let value: string
      if (type === 'inlineStr') value = textOf(cell)
      else if (type === 's') value = shared[Number(raw)] ?? ''
      else if (type === 'b') value = raw === '1' ? 'TRUE' : 'FALSE'
      else value = raw
      while (cells.length < column) cells.push('')
      cells[column] = value.trim()
    }
    // Se respetan las filas vacias intermedias para que el numero de fila coincida con Excel.
    while (rows.length < rowNumber - 1) rows.push([])
    rows.push(cells)
  }
  return rows
}
