<script setup lang="ts">
import { useCollapseTransition } from '../../../../animation/useCollapseTransition'

// Una linea del resumen que se puede abrir para cambiarla.
defineProps<{ title: string; summary: string; open: boolean; action?: string }>()
defineEmits<{ toggle: [] }>()
const collapse = useCollapseTransition()
</script>

<template>
  <section class="review-section">
    <button type="button" class="review-section-head" :aria-expanded="open" @click="$emit('toggle')">
      <span class="review-section-text">
        <strong>{{ title }}</strong>
        <span>{{ summary }}</span>
      </span>
      <span class="review-section-action">{{ open ? 'Cerrar' : (action ?? 'Cambiar') }}</span>
    </button>
    <Transition :css="false" @enter="collapse.onEnter" @leave="collapse.onLeave">
      <div v-if="open" class="review-section-body">
        <slot />
      </div>
    </Transition>
  </section>
</template>

<style scoped src="./reviewSection.css"></style>
