import { beforeEach, describe, expect, it } from 'vitest'
import { BANKS, useImportFlow } from '..'

const bank = (id: string) => BANKS.find((option) => option.id === id)!

describe('useImportFlow', () => {
  beforeEach(() => localStorage.clear())

  it('empieza preguntando el banco y sigue con la billetera', () => {
    const flow = useImportFlow()
    expect(flow.stage.value).toBe('bank')
    flow.chooseBank(bank('bdv'))
    expect(flow.stage.value).toBe('wallet')
  })

  it('una planilla no pregunta billetera', () => {
    const flow = useImportFlow()
    flow.chooseBank(bank('sheet'))
    expect(flow.stage.value).toBe('upload')
    expect(flow.back()).toBe(true)
    expect(flow.stage.value).toBe('bank')
    expect(flow.back()).toBe(false)
  })

  it('al volver empieza en el banco, con el ultimo marcado', () => {
    useImportFlow().chooseBank(bank('zinli'))
    const flow = useImportFlow()
    expect(flow.stage.value).toBe('bank')
    expect(flow.bank.value?.id).toBe('zinli')
  })
})
