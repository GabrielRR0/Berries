import { describe, expect, it } from 'vitest'
import { buildPolicy } from '../contentSecurityPolicy'

const directive = (policy: string, name: string) => policy.split('; ').find((part) => part.startsWith(`${name} `))!

describe('CSP de la app', () => {
  it('no permite scripts en linea ni eval', () => {
    const scripts = directive(buildPolicy(null), 'script-src')
    expect(scripts).not.toContain("'unsafe-inline'")
    expect(scripts).not.toContain("'unsafe-eval'")
  })

  it('no permite enviar datos a cualquier sitio', () => {
    const policy = buildPolicy(null)
    for (const name of ['connect-src', 'img-src', 'frame-src']) {
      expect(directive(policy, name).split(' ')).not.toContain('https:')
      expect(directive(policy, name)).not.toContain('*')
    }
  })

  it('agrega la API cuando vive en otro dominio', () => {
    expect(directive(buildPolicy('https://api.ejemplo.com'), 'connect-src')).toContain('https://api.ejemplo.com')
  })
})
