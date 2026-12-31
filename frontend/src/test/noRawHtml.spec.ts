import { describe, expect, it } from 'vitest'

// El texto que viene de archivos o del servidor se muestra siempre como texto.
const sources = import.meta.glob(['../**/*.vue', '../**/*.ts', '!../**/specs/**', '!../test/**'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

describe('seguridad', () => {
  it('nadie inserta HTML crudo', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(100)
    const offenders = Object.entries(sources)
      .filter(([, code]) => /v-html|\.innerHTML\s*=|\.outerHTML\s*=|insertAdjacentHTML|document\.write\(/.test(code))
      .map(([path]) => path)
    expect(offenders).toEqual([])
  })
})
