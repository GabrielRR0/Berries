import { describe, expect, it } from 'vitest'
import type { PdfItem } from '../../../../shared/types'
import { parseImportPdf } from '../..'

const at = (x: number, y: number, text: string, width = 40): PdfItem => ({ page: 1, x, y, width, text })

const movement = (y: number, reason: string, description: string, reference: string, amount: string) => [
  at(90, y, '06/11/2026', 65),
  at(210, y, reason, 60),
  at(301, y, description, 100),
  at(524, y, reference, 85),
  at(670, y, amount),
]

const statement = (closing: string): PdfItem[] => [
  at(69, 1145, 'Resumen de movimientos:', 222),
  at(609, 1052, 'Saldo inicial del mes:', 105),
  at(717, 1052, '$1.00', 24),
  // La ligadura "fi" llega como un trozo suelto.
  at(613, 1023, 'Saldo', 28.7),
  at(644, 1023, 'fi', 6.7),
  at(651, 1023, 'nal del mes:', 59),
  at(713, 1023, closing, 28),
  at(91, 883, 'Fecha', 39),
  at(220, 883, 'Motivo', 45),
  at(369, 883, 'Descripción', 77),
  at(538, 883, 'Referencia', 70),
  at(676, 883, 'Monto', 41),
  ...movement(749, 'Recargaste', 'Recarga', '100000000001', '$50.00'),
  ...movement(682, 'Enviaste', 'Persona Inventada', '100000000002', '-$40.00'),
  ...movement(614, 'Pagaste', 'TIENDA', '100000000003', '-$9.99'),
  at(349, 123, 'Tu dinero Zin límite | Zinli.com', 110),
]

describe('resumen de movimientos de Zinli', () => {
  it('distingue pagos, recargas y envios y cuadra con los saldos del mes', () => {
    const parsed = parseImportPdf(statement('$1.01'))
    expect(parsed.check).toEqual({ ok: true, problems: [], opening: 1, closing: 1.01 })
    expect(parsed.rows.map((row) => [row.kind, row.amount, row.group])).toEqual([
      ['income', 50, 'wallet_topup'],
      ['expense', 40, 'wallet_send'],
      ['expense', 9.99, 'bank_expense'],
    ])
    expect(parsed.rows[1]!.alternateFingerprints).toEqual(['ref|USD|100000000002|out'])
  })

  it('avisa si la suma no llega al saldo final', () => {
    expect(parseImportPdf(statement('$7.00')).check!.problems).toEqual(['la suma de los movimientos no llega al saldo final'])
  })
})
