import { describe, expect, it } from 'vitest'
import type { Tray, TrayItem } from '../../../../services/imports/interfaces/imports.interface'
import { buildQuestions, readyItems } from '../questions'

function item(changes: Partial<TrayItem>): TrayItem {
  return {
    id: 'a', batchId: 'b', source: 'bdv_statement', line: 1, group: 'bank_income', originalKind: 'income', kind: 'income',
    status: 'needs_info', reason: null, matchedItemId: null, walletId: 'w', counterWalletId: null, amount: 10,
    counterAmount: null, fee: 0, occurredOn: '2026-11-05', label: 'Pago', answered: false, questionKey: 'pago', ...changes,
  }
}

const tray = (items: TrayItem[]): Tray => ({ items, batches: [] })

describe('preguntas de la bandeja', () => {
  it('junta las parecidas y pone primero las que resuelven mas filas', () => {
    const questions = buildQuestions(
      tray([item({ id: '1', questionKey: 'otro' }), item({ id: '2' }), item({ id: '3' })]),
    )
    expect(questions.map((question) => [question.type, question.items.length])).toEqual([['incoming', 2], ['incoming', 1]])
  })

  it('lo que necesita un monto se pregunta fila por fila', () => {
    const questions = buildQuestions(tray([item({ id: '1', kind: 'transfer' }), item({ id: '2', kind: 'transfer' })]))
    expect(questions.map((question) => question.type)).toEqual(['missing', 'missing'])
  })

  it('lo listo y lo absorbido por otra fila no se preguntan', () => {
    const current = tray([item({ status: 'ready' }), item({ id: '2', status: 'matched' })])
    expect(buildQuestions(current)).toEqual([])
    expect(readyItems(current)).toHaveLength(1)
  })
})
