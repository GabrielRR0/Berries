import { describe, expect, it } from 'vitest'
import { validateReply } from '../validate'

const table = (rows: unknown) => ({ ok: true, data: { kind: 'table', rows } })

describe('barrera 3: lo que sale del lector aislado', () => {
  it('limpia los textos y rellena huecos', () => {
    // eslint-disable-next-line no-sparse-arrays
    expect(validateReply(table([['a\u0000b\u202E', , 'x'.repeat(900)]]))).toEqual({
      kind: 'table',
      rows: [['ab', '', 'x'.repeat(500)]],
    })
  })

  it.each([
    null,
    'texto',
    { ok: true },
    table('no'),
    table([[{ toString: 'x' }]]),
    table(Array.from({ length: 3000 }, () => [])),
    { ok: true, data: { kind: 'pdf', items: [{ page: 999, x: 0, y: 0, width: 0, text: '' }] } },
    { ok: true, data: { kind: 'pdf', items: [{ page: 1, x: Number.NaN, y: 0, width: 0, text: '' }] } },
    { ok: true, data: { kind: 'html', rows: [] } },
  ])('rechaza una respuesta inesperada (%#)', (reply) => {
    expect(() => validateReply(reply)).toThrow()
  })
})
