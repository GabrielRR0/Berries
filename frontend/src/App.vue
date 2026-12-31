<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, type RouteLocationNormalizedLoaded } from 'vue-router'
import SectionPager from './components/layout/SectionPager.vue'
import QuickRegisterHost from './components/quickRegister/QuickRegisterHost.vue'
import BottomTabBar from './components/ui/BottomTabBar.vue'
import ToastBanner from './components/ui/ToastBanner.vue'
import { useOnlineStatus } from './composables/connectivity/useOnlineStatus'
import { isAnySheetOpen } from './composables/layout/useSheetPresence'
import { useLooseRouteSwipe } from './composables/navigation/useLooseRouteSwipe'
import { usePageTransitionName } from './composables/navigation/usePageTransition'
import { useToast } from './composables/toast/useToast'
import { useAuthStore } from './stores/auth.store'
import { useOfflineQueueStore } from './stores/offlineQueue.store'
import { EXPIRED_NOTICE_KEY } from './utils/session'

const authStore = useAuthStore()
const { showToast } = useToast()
const offlineQueue = useOfflineQueueStore()
const route = useRoute()
const transitionName = usePageTransitionName()
const { isOnline } = useOnlineStatus()

// Reconexion dispara la sincronizacion sola - vive aca (no dentro del store)
// para no depender de que pantalla instancie useOfflineQueueStore() primero.
watch(isOnline, (online) => {
  if (online) offlineQueue.syncAll().catch(() => {})
})

// Al cerrar sesion se sacan de la cola los archivos sin enviar: no son de quien entre despues.
watch(
  () => authStore.isAuthenticated,
  (authenticated) => {
    if (!authenticated) offlineQueue.discardImports()
  },
)

// BottomTabBar vive UNA sola vez aca (position:fixed, fuera del paginador) -
// queda quieta mientras las secciones se deslizan por debajo.
const showChrome = computed(() => Boolean(route.meta.requiresAuth) && !route.meta.hideTabBar)

// Las secciones (rutas con meta.order) las pinta SectionPager.vue, con
// instancias persistentes; el RouterView queda solo para las pantallas
// sueltas (calculadora, crear/editar meta, tasas, ...), que entran por encima
// del paginador con el <Transition> de siempre.
const isSection = (r: RouteLocationNormalizedLoaded) => typeof r.meta.order === 'number'
const isSectionRoute = computed(() => isSection(route))

// En una pantalla suelta (fuera de las 4 de la barra) deslizar vuelve a la
// pagina anterior, o a Inicio (ver useLooseRouteSwipe.ts). Solo con sesion
// iniciada y sin un sheet abierto (los sheets tienen su propio gesto).
const looseViewportRef = ref<HTMLElement | null>(null)
useLooseRouteSwipe(
  looseViewportRef,
  () => Boolean(route.meta.requiresAuth) && !isSectionRoute.value && !isAnySheetOpen.value,
)

// Al volver a la app despues de un rato se pregunta al servidor si la sesion sigue: si vencio,
// se va al login antes de que el usuario toque nada.
function checkSession() {
  if (document.visibilityState === 'visible' && authStore.token && isOnline.value) {
    authStore.fetchMe().catch(() => {})
  }
}
onMounted(() => document.addEventListener('visibilitychange', checkSession))
onUnmounted(() => document.removeEventListener('visibilitychange', checkSession))

onMounted(() => {
  if (!sessionStorage.getItem(EXPIRED_NOTICE_KEY)) return
  sessionStorage.removeItem(EXPIRED_NOTICE_KEY)
  showToast('Tu sesión terminó. Vuelve a entrar para seguir.', 'info')
})

// Repuebla "user" al recargar la pagina cuando ya hay un token persistido
// (ver stores/auth.store.ts) - sin esto, TopHeader no tendria iniciales de
// avatar hasta el proximo login/register manual. Si el token ya no es
// valido, fetchMe() se encarga de limpiar la sesion sola.
onMounted(() => {
  if (authStore.token && !authStore.user) {
    authStore.fetchMe().catch(() => {
      // Error ya manejado dentro del store (logout en 401); un error de red
      // transitorio no debe romper el arranque de la app.
    })
  }
})
</script>

<template>
  <!-- is-covered: una pantalla suelta (Deudas, Apariencia, ...) esta encima del paginador;
       sin esconder los headers fijos de las secciones de abajo se veian encimados con
       el de la pantalla suelta (ver sectionPager.css). -->
  <SectionPager v-if="authStore.isAuthenticated" :class="{ 'is-covered': !isSectionRoute }" />

  <div ref="looseViewportRef" class="route-transition-viewport" :class="{ 'is-passthrough': isSectionRoute }">
    <RouterView v-slot="{ Component, route: currentRoute }">
      <Transition :name="transitionName">
        <component :is="Component" v-if="Component && !isSection(currentRoute)" :key="currentRoute.path" />
      </Transition>
    </RouterView>
  </div>

  <BottomTabBar v-if="showChrome" />
  <QuickRegisterHost v-if="showChrome" />
  <ToastBanner />
</template>
