<script setup lang="ts">
import { computed } from 'vue'
import type { ImportDraft } from '../../../../utils/importDraft'

// El borrador guardado: continuar donde quedo, o descartarlo.
const props = defineProps<{ draft: ImportDraft }>()
defineEmits<{ resume: []; discard: [] }>()

const savedOn = computed(() => new Date(props.draft.savedAt).toLocaleDateString('es', { day: 'numeric', month: 'long' }))
</script>

<template>
  <section class="draft-card">
    <p class="draft-title">Tienes un borrador sin guardar</p>
    <p class="draft-detail">{{ draft.parsed.title }} · {{ draft.parsed.rows.length }} movimientos · guardado el {{ savedOn }}</p>
    <div class="draft-actions">
      <button type="button" class="draft-resume" @click="$emit('resume')">Continuar</button>
      <button type="button" class="draft-discard" @click="$emit('discard')">Descartar</button>
    </div>
  </section>
</template>

<style scoped src="./draftCard.css"></style>
