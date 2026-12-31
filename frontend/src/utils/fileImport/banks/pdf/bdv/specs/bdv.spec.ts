import { describe, expect, it } from 'vitest'
import type { PdfItem } from '../../../../shared/types'
import { parseImportPdf } from '../..'

// Estado de cuenta inventado, con la misma disposicion que el real.
const at = (x: number, y: number, text: string, width = 20, page = 1): PdfItem => ({ page, x, y, width, text })

function movement(y: number, reference: string, description: string[], mov: 'ND' | 'NC', amounts: [string, string, string]) {
  const lines = description.length === 1 ? [y] : [y + 5.5, y - 5.5]
  return [
    at(18, y, reference, 52),
    ...description.map((text, index) => at(80, lines[index]!, text, 190)),
    at(316, y, '02/09/2026', 36),
    at(368, y, mov, 10),
    at(433, y, amounts[0]),
    at(495, y, amounts[1]),
    at(557, y, amounts[2]),
  ]
}

function statement(totals = { count: '3', closing: '850,00' }): PdfItem[] {
  return [
    at(227, 726, 'Estado de cuenta moneda nacional', 140),
    at(235, 619, 'Saldo final', 32),
    at(417, 619, 'Total créditos', 41),
    at(502, 619, 'Total transacciones', 58),
    at(235, 604, totals.closing, 31),
    at(417, 604, '500,00', 41),
    at(525, 604, totals.count, 12),
    ...['Referencia', 'Descripción', 'Fecha', 'Mov', 'Débito', 'Crédito', 'Saldo'].map((title, index) =>
      at([18, 80, 325, 368, 414, 475, 540][index]!, 517, title),
    ),
    at(80, 497, 'SALDO INICIAL', 48),
    at(316, 497, '01/09/2026', 36),
    at(368, 497, 'SI', 6),
    at(439, 497, '0,00', 13),
    at(501, 497, '0,00', 13),
    at(550, 497, '1.000,00', 27),
    ...movement(480, '0677000000001', ['PAGOMOVIL TERCEROS BDV PERSONA INVENTADA', 'CANAL 54 0400***0000'], 'ND', ['-600,00', '0,00', '400,00']),
    ...movement(457, '0210000000001', ['COBRO COMISION PAG MOVIL'], 'ND', ['-50,00', '0,00', '350,00']),
    ...movement(440, '0677000000002', ['OPERACION PAGOMOVIL BDV'], 'NC', ['0,00', '500,00', '850,00']),
  ]
}

describe('estado de cuenta del Banco de Venezuela', () => {
  it('lee las columnas, une la descripcion partida y cuadra con el saldo', () => {
    const parsed = parseImportPdf(statement())
    expect(parsed.check).toEqual({ ok: true, problems: [], opening: 1000, closing: 850 })
    expect(parsed.rows.map((row) => [row.kind, row.amount, row.group, row.category])).toEqual([
      ['expense', 600, 'bank_expense', 'Otros gastos'],
      ['expense', 50, 'bank_fee', 'Comisión'],
      ['income', 500, 'bank_income', 'Otros ingresos'],
    ])
    expect(parsed.rows[0]!.label).toBe('PAGOMOVIL TERCEROS BDV PERSONA INVENTADA CANAL 54 0400***0000')
    expect(parsed.rows[0]!.currency).toBe('VEF')
  })

  it('avisa si faltan movimientos o el saldo no cuadra', () => {
    const parsed = parseImportPdf(statement({ count: '4', closing: '900,00' }))
    expect(parsed.check!.ok).toBe(false)
    expect(parsed.check!.problems).toEqual(['el banco dice 4 movimientos y se leyeron 3', 'el saldo final no coincide'])
  })

  it('un PDF de otro origen se rechaza con un mensaje claro', () => {
    expect(() => parseImportPdf([at(10, 10, 'Factura')])).toThrow(/Todavía no entiendo/)
  })
})
