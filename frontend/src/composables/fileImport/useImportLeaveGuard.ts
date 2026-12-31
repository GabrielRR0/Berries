import { onBeforeUnmount, onMounted, shallowRef } from 'vue'
import { onBeforeRouteLeave, useRouter } from 'vue-router'

export const LEAVE_WHILE_IMPORTING = 'La importación sigue en curso. Si sales ahora, las filas que faltan no se envían.'

// Con un archivo cargado o importando, salir de la pantalla no navega: deja pendiente el destino
// para que la pantalla pregunte con su propia hoja (BottomSheet) antes de salir.
export function createLeaveGuard(shouldAsk: () => boolean) {
  // Adonde queria ir; null = no hay pregunta abierta.
  const pendingTarget = shallowRef<string | null>(null)
  let allowed = false
  return {
    pendingTarget,
    onRouteLeave(to: { fullPath: string }): boolean {
      if (allowed || !shouldAsk()) return true
      pendingTarget.value = to.fullPath
      return false
    },
    // "Salir igual": devuelve el destino y deja pasar la siguiente navegacion.
    leave(): string | null {
      const target = pendingTarget.value
      pendingTarget.value = null
      if (target) allowed = true
      return target
    },
    stay() {
      pendingTarget.value = null
    },
    // Recargar o cerrar la pestana: el navegador no deja mostrar otra cosa que su propio aviso.
    onBeforeUnload(event: BeforeUnloadEvent) {
      if (!shouldAsk()) return
      event.preventDefault()
      event.returnValue = LEAVE_WHILE_IMPORTING
    },
  }
}

export function useImportLeaveGuard(shouldAsk: () => boolean) {
  const router = useRouter()
  const guard = createLeaveGuard(shouldAsk)
  onBeforeRouteLeave((to) => guard.onRouteLeave(to))
  onMounted(() => window.addEventListener('beforeunload', guard.onBeforeUnload))
  onBeforeUnmount(() => window.removeEventListener('beforeunload', guard.onBeforeUnload))
  return {
    pendingLeave: guard.pendingTarget,
    stay: guard.stay,
    leave() {
      const target = guard.leave()
      if (target) void router.push(target)
    },
  }
}
