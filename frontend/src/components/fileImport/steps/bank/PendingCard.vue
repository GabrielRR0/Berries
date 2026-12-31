<script setup lang="ts">
import { vPress } from '../../../../animation/vPress'

// "Te faltan N por revisar", o el acceso a lo ya importado (para deshacer).
defineProps<{ pending: number }>()
defineEmits<{ open: [] }>()
</script>

<template>
  <section class="pending-card">
    <p class="pending-title">
      {{ pending > 0 ? `Tienes ${pending} ${pending === 1 ? 'movimiento' : 'movimientos'} por revisar` : 'Ya importaste archivos' }}
    </p>
    <button v-press="0.97" type="button" class="pending-open" @click="$emit('open')">
      {{ pending > 0 ? 'Revisar' : 'Verlos' }}
    </button>
  </section>
</template>

<style scoped src="./pendingCard.css"></style>
