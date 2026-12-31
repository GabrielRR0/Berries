import { describe, expect, it } from 'vitest'
import { parseCsv } from '../sandbox/page/host/table/csv'
import { MAX_IMPORT_COLUMNS, MAX_IMPORT_ROWS } from '../../shared/limits'
import { readTableFile } from '..'
import { readZipEntries } from '../sandbox/page/host/table/xlsx/unzip'
import { readXlsxRows } from '../sandbox/page/host/table/xlsx'
import { buildXlsx } from './xlsxFixture'

const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'

function sheet(body: string, prolog = ''): string {
  return `<?xml version="1.0"?>${prolog}<worksheet xmlns="${NS}"><sheetData>${body}</sheetData></worksheet>`
}

function xlsx(sheetXml: string): File {
  return new File([buildXlsx([], { sheetXml }) as BlobPart], 'armado.xlsx')
}

describe('archivos armados para dañar la pantalla', () => {
  it('una fila con numero enorme se rechaza sin rellenar un millon de filas', async () => {
    const bytes = buildXlsx([], { sheetXml: sheet('<row r="1048576"><c r="A1048576" t="inlineStr"><is><t>x</t></is></c></row>') })
    await expect(readXlsxRows(bytes)).rejects.toThrow(`más de ${MAX_IMPORT_ROWS} filas`)
  })

  it('una celda en la ultima columna de Excel se rechaza sin rellenar 16.384 columnas', async () => {
    const bytes = buildXlsx([], { sheetXml: sheet('<row r="1"><c r="XFD1" t="inlineStr"><is><t>x</t></is></c></row>') })
    await expect(readXlsxRows(bytes)).rejects.toThrow(`más de ${MAX_IMPORT_COLUMNS} columnas`)
  })

  it('un DOCTYPE con entidades (expansion sin fin) se rechaza antes de interpretar el XML', async () => {
    const prolog = '<!DOCTYPE lol [<!ENTITY a "aaaaaaaaaa"><!ENTITY b "&a;&a;&a;&a;&a;&a;&a;&a;&a;&a;">]>'
    const file = xlsx(sheet('<row r="1"><c r="A1" t="inlineStr"><is><t>&b;</t></is></c></row>', prolog))
    await expect(readTableFile(file)).rejects.toThrow('no es válido')
  })

  it('un csv con demasiadas filas o columnas se corta mientras se lee', () => {
    expect(() => parseCsv('a\n'.repeat(MAX_IMPORT_ROWS + 5))).toThrow(`más de ${MAX_IMPORT_ROWS} filas`)
    expect(() => parseCsv(`${','.repeat(MAX_IMPORT_COLUMNS + 5)}\n`)).toThrow(`más de ${MAX_IMPORT_COLUMNS} columnas`)
  })

  it('una entrada que se infla mas alla del tope se corta (bomba de zip)', async () => {
    // 41 MB de ceros comprimen a unos pocos KB.
    const huge = sheet(`<row r="1"><c r="A1"><v>${'0'.repeat(41 * 1024 * 1024)}</v></c></row>`)
    const bytes = buildXlsx([], { sheetXml: huge })
    expect(bytes.byteLength).toBeLessThan(1024 * 1024)
    await expect(readZipEntries(bytes, (name) => name.endsWith('sheet1.xml'))).rejects.toThrow('demasiado grande')
  })

  it('un archivo normal sigue leyendose', async () => {
    const file = xlsx(sheet('<row r="1"><c r="A1" t="inlineStr"><is><t>Fecha</t></is></c><c r="B1" t="inlineStr"><is><t>Monto</t></is></c></row>'))
    expect(await readTableFile(file)).toEqual([['Fecha', 'Monto']])
  })
})

describe('montos fuera de rango', () => {
  it('un numero con cientos de digitos no se lee como infinito', async () => {
    const { parsePlainNumber } = await import('../../shared/cells')
    expect(parsePlainNumber('9'.repeat(400))).toBeNull()
  })

  it('una fila con un monto absurdo se salta con su motivo', async () => {
    const { parseImportTable } = await import('../../banks/spreadsheet')
    const { planImport } = await import('../../plan/importPlan')
    const parsed = parseImportTable(parseCsv('Fecha,Monto,Categoría\n2026-12-01,5000000000000,Comida\n2026-12-01,20,Comida'))
    const wallets = [{ id: 'w', name: 'Caja', currency: 'USD', balance: 0, createdAt: '2026-01-01T00:00:00Z' }]
    const planned = planImport({ parsed, wallets, choice: { '*': 'w' }, importKeys: new Map(), registeredRowIds: new Set() })
    expect(planned.map((entry) => entry.skipReason)).toEqual(['El monto es demasiado grande para ser real: revisa esta fila en el archivo.', null])
  })
})
