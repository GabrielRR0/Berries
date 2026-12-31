<script setup lang="ts">
import { useRouter } from 'vue-router'

// Boton que abre "Importar archivo" (.xlsx / .csv). Usa las mismas clases que el de capturas
// para verse igual en la barra de Movimientos.
defineProps<{ label?: string }>()
const router = useRouter()
</script>

<template>
  <button
    type="button"
    class="capture-trigger"
    aria-label="Importar movimientos desde un archivo"
    title="Importar movimientos desde un archivo (.pdf, .xlsx o .csv)"
    @click="router.push({ name: 'movimientos-importar' })"
  >
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" stroke-linejoin="round" />
      <path d="M14 3v5h5M12 11v6M9.5 14.5 12 17l2.5-2.5" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
    <span v-if="label" class="capture-trigger-label">{{ label }}</span>
  </button>
</template>

<style scoped src="./fileImportEntryButton.css"></style>
