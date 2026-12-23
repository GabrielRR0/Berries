import { describe, expect, it, vi } from 'vitest'
import { createLeaveGuard, LEAVE_WHILE_IMPORTING } from '../useImportLeaveGuard'

function unloadEvent() {
  return { preventDefault: vi.fn(), returnValue: '' } as unknown as BeforeUnloadEvent
}

describe('salir mientras se importa', () => {
  it('sin importar se sale sin preguntar y recargar no avisa', () => {
    const guard = createLeaveGuard(() => false)
    expect(guard.onRouteLeave({ fullPath: '/movimientos' })).toBe(true)
    expect(guard.pendingTarget.value).toBeNull()
    const event = unloadEvent()
    guard.onBeforeUnload(event)
    expect(event.preventDefault).not.toHaveBeenCalled()
  })

  it('importando no navega: abre la pregunta de Berry y "Seguir importando" la cierra', () => {
    const guard = createLeaveGuard(() => true)
    expect(guard.onRouteLeave({ fullPath: '/movimientos' })).toBe(false)
    expect(guard.pendingTarget.value).toBe('/movimientos')
    guard.stay()
    expect(guard.pendingTarget.value).toBeNull()
    expect(guard.onRouteLeave({ fullPath: '/movimientos' })).toBe(false)
  })

  it('"Salir igual" devuelve el destino y deja pasar esa navegacion', () => {
    const guard = createLeaveGuard(() => true)
    guard.onRouteLeave({ fullPath: '/inicio' })
    expect(guard.leave()).toBe('/inicio')
    expect(guard.pendingTarget.value).toBeNull()
    expect(guard.onRouteLeave({ fullPath: '/inicio' })).toBe(true)
  })

  it('importando, recargar o cerrar la pestana pide el aviso del navegador', () => {
    const guard = createLeaveGuard(() => true)
    const event = unloadEvent()
    guard.onBeforeUnload(event)
    expect(event.preventDefault).toHaveBeenCalled()
    expect(event.returnValue).toBe(LEAVE_WHILE_IMPORTING)
  })
})
