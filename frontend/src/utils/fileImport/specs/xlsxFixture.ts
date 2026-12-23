import { deflateRawSync } from 'node:zlib'

// Arma un .xlsx minimo (ZIP con XML) para los tests, sin dependencias. `rows` usa textos en
// linea como el export de Binance; `shared` = true usa la tabla de textos compartidos como Excel.

function zip(files: Record<string, string>): Uint8Array {
  const encoder = new TextEncoder()
  const locals: Uint8Array[] = []
  const centrals: Uint8Array[] = []
  let offset = 0
  for (const [name, content] of Object.entries(files)) {
    const nameBytes = encoder.encode(name)
    const data = new Uint8Array(deflateRawSync(encoder.encode(content)))
    const local = new Uint8Array(30 + nameBytes.length + data.length)
    const lv = new DataView(local.buffer)
    lv.setUint32(0, 0x04034b50, true)
    lv.setUint16(8, 8, true)
    lv.setUint32(18, data.length, true)
    lv.setUint16(26, nameBytes.length, true)
    local.set(nameBytes, 30)
    local.set(data, 30 + nameBytes.length)

    const central = new Uint8Array(46 + nameBytes.length)
    const cv = new DataView(central.buffer)
    cv.setUint32(0, 0x02014b50, true)
    cv.setUint16(10, 8, true)
    cv.setUint32(20, data.length, true)
    cv.setUint16(28, nameBytes.length, true)
    cv.setUint32(42, offset, true)
    central.set(nameBytes, 46)

    locals.push(local)
    centrals.push(central)
    offset += local.length
  }
  const centralSize = centrals.reduce((sum, part) => sum + part.length, 0)
  const end = new Uint8Array(22)
  const ev = new DataView(end.buffer)
  ev.setUint32(0, 0x06054b50, true)
  ev.setUint16(8, centrals.length, true)
  ev.setUint16(10, centrals.length, true)
  ev.setUint32(12, centralSize, true)
  ev.setUint32(16, offset, true)

  const out = new Uint8Array(offset + centralSize + 22)
  let position = 0
  for (const part of [...locals, ...centrals, end]) {
    out.set(part, position)
    position += part.length
  }
  return out
}

function columnName(index: number): string {
  let name = ''
  let n = index + 1
  while (n > 0) {
    const rem = (n - 1) % 26
    name = String.fromCharCode(65 + rem) + name
    n = Math.floor((n - 1) / 26)
  }
  return name
}

function escapeXml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

// rows[i][j] = texto de la celda (vacio = sin celda). Las filas empiezan en `firstColumn`.
// `sheetXml` reemplaza la hoja entera (para probar archivos armados a mano).
export function buildXlsx(rows: string[][], options: { shared?: boolean; firstColumn?: number; sheetXml?: string } = {}): Uint8Array {
  const shared: string[] = []
  const firstColumn = options.firstColumn ?? 0
  const sheetRows = rows
    .map((cells, rowIndex) => {
      const r = rowIndex + 1
      const xmlCells = cells
        .map((value, columnIndex) => {
          if (value === '') return ''
          const ref = `${columnName(columnIndex + firstColumn)}${r}`
          if (options.shared) {
            shared.push(value)
            return `<c r="${ref}" t="s"><v>${shared.length - 1}</v></c>`
          }
          return `<c r="${ref}" t="inlineStr"><is><t>${escapeXml(value)}</t></is></c>`
        })
        .join('')
      return `<row r="${r}">${xmlCells}</row>`
    })
    .join('\n')

  const files: Record<string, string> = {
    '[Content_Types].xml': '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>',
    'xl/workbook.xml':
      '<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Hoja1" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels':
      '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Target="worksheets/sheet1.xml" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet"/></Relationships>',
    'xl/worksheets/sheet1.xml': options.sheetXml ?? `<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${sheetRows}</sheetData></worksheet>`,
  }
  if (options.shared) {
    files['xl/sharedStrings.xml'] =
      `<?xml version="1.0"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${shared.map((text) => `<si><t>${escapeXml(text)}</t></si>`).join('')}</sst>`
  }
  return zip(files)
}

export const BINANCE_HEADERS = [
  'Número de orden',
  'Tipo de orden',
  'Activo',
  'Tipo de Fiat',
  'Precio total',
  'Precio',
  'Cantidad',
  'Tipo de cambio',
  'Comisión del Creador',
  'Comisión del tomador',
  'Contraparte',
  'Estado',
  'Hora de creación',
]

// Mismo formato que el "Historial de órdenes C2C" real: datos del titular arriba, la tabla
// empieza en la columna C y en la fila 10.
export function binanceRows(orders: string[][]): string[][] {
  return [
    [],
    ['', '', '', '', '', '', '', '', '', '', '', 'www.binance.com'],
    ['Historial de órdenes C2C'],
    [],
    ['Nombre', 'TITULAR DE PRUEBA'],
    ['Id. de usuario', '123', '', 'Periodo(UTC--4)', '2026-11-01 to 2026-12-18'],
    [],
    [],
    [],
    BINANCE_HEADERS,
    ...orders,
  ]
}

export const LEDGER_HEADERS = ['ID de usuario', 'Tiempo', '', 'Cuenta', 'Operación', '', 'Moneda', 'Cambio', '', 'Observación']

// Mismo formato que el "Historial de transacciones" real: columnas con huecos vacios entre medio.
export function ledgerRows(entries: [time: string, operation: string, coin: string, change: string, remark: string][]): string[][] {
  return [
    [],
    ['Historial de transacciones'],
    ['Id. de usuario', '123', '', 'Periodo(UTC--4)', '2026-10-21 to 2026-12-22'],
    LEDGER_HEADERS,
    ...entries.map(([time, operation, coin, change, remark]) => ['123', time, '', 'Spot', operation, '', coin, change, '', remark]),
  ]
}
