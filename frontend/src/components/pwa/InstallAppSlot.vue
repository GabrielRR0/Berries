<script setup lang="ts">
import { computed } from 'vue'
import { useCollapseTransition } from '../../animation/useCollapseTransition'
import { useInstallPrompt } from '../../composables/pwa/useInstallPrompt'
import InstallAppCard from './InstallAppCard.vue'

// Lugar de la tarjeta "Instalar app" en una pantalla (Inicio, Login, Registro):
// decide si se muestra y la anima al entrar/salir (nunca un v-if seco). `show`
// deja a la pantalla apagarla (p. ej. solo en el paso 1 del registro). La clase
// que reciba va a la tarjeta, no a la raiz (la raiz es un <Transition>).
defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{ show?: boolean }>(), { show: true })

const { canShow } = useInstallPrompt()
const collapse = useCollapseTransition()
const visible = computed(() => props.show && canShow.value)
</script>

<template>
  <Transition :css="false" @enter="collapse.onEnter" @leave="collapse.onLeave">
    <InstallAppCard v-if="visible" v-bind="$attrs" />
  </Transition>
</template>
