import { describe, expect, it } from 'vitest'
import { balanceGap } from '../balanceGap'

describe('diferencia de saldo', () => {
  it('dice si sobra, falta o cuadra, sin fallar por céntimos', () => {
    expect(balanceGap(1000, 700, 'USD')).toContain('de más')
    expect(balanceGap(700, '1000', 'USD')).toContain('le faltan')
    expect(balanceGap(0.1 + 0.2, 0.3, 'USD')).toContain('Cuadra')
    expect(balanceGap(1000, '', 'USD')).toBeNull()
  })
})
