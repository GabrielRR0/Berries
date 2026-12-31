import { describe, expect, it } from 'vitest'
import { displayFileName } from '../../shared/cleanText'
import { inspectFile } from '../inspectFile'

const file = (content: string, name: string) => new File([content], name)

describe('barrera 1: antes de abrir', () => {
  it.each([
    ['%PDF-1.7', 'a.pdf', 'pdf'],
    ['PK\u0003\u0004', 'a.xlsx', 'xlsx'],
    ['Fecha;Monto', 'a.CSV', 'csv'],
  ])('acepta %s como %s', async (content, name, kind) => {
    expect((await inspectFile(file(content, name))).kind).toBe(kind)
  })

  it.each([
    ['PK\u0003\u0004', 'factura.pdf'],
    ['%PDF-1.7', 'a.csv'],
    ['<!doctype html><script></script>', 'a.csv'],
    ['MZ\u0000\u0000', 'a.csv'],
    ['hola', 'a.xlsx'],
    ['hola', 'a.xlsm'],
    ['%PDF-1.7', 'estado.pdf.exe'],
    ['', 'a.pdf'],
  ])('rechaza %j llamado %s', async (content, name) => {
    await expect(inspectFile(file(content, name))).rejects.toThrow()
  })

  it('rechaza mas de 5 MB', async () => {
    await expect(inspectFile(file('%PDF-' + 'x'.repeat(5 * 1024 * 1024), 'a.pdf'))).rejects.toThrow(/5 MB/)
  })

  it('el nombre se muestra sin caracteres que inviertan el texto y recortado', () => {
    expect(displayFileName('estado\u202Efdp.exe')).toBe('estadofdp.exe')
    expect(displayFileName(`${'a'.repeat(5000)}.pdf`).length).toBeLessThanOrEqual(60)
  })
})
