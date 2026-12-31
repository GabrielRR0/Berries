import { describe, expect, it, vi } from 'vitest'
import { useExampleTray } from '..'

describe('probar con un ejemplo', () => {
  it('se responde y se "guarda" sin llamar al servidor', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch')
    const example = useExampleTray()
    expect([example.ready.value.length, example.pending.value, example.matched.value]).toEqual([3, 6, 1])

    const [incoming, duplicate] = example.questions.value
    await example.answer({ ids: incoming!.items.map((item) => item.id), action: 'income' })
    await example.answer({ ids: [duplicate!.items[0]!.id], action: 'ignore' })
    expect(example.question.value).toBeNull()
    expect(example.ready.value).toHaveLength(5)

    await example.confirm()
    expect(example.pending.value).toBe(0)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('pasar desde una cuenta en otra moneda pregunta cuanto fue', async () => {
    const example = useExampleTray()
    await example.answer({ ids: ['gift-1'], action: 'transfer', walletId: 'binance' })
    expect(example.questions.value.some((question) => question.type === 'missing')).toBe(true)

    await example.answer({ ids: ['gift-1'], action: 'complete', amount: 2 })
    expect(example.ready.value.find((item) => item.id === 'gift-1')).toMatchObject({ amount: 2, counterAmount: 1500 })
  })
})
