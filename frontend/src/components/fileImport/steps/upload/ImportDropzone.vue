<script setup lang="ts">
import { ref } from 'vue'
import { vPress } from '../../../../animation/vPress'
import { IMPORT_FILE_ACCEPT } from '../../../../utils/fileImport'

// Elegir o arrastrar el archivo.
defineProps<{ disabled?: boolean }>()
const emit = defineEmits<{ file: [file: File] }>()

const input = ref<HTMLInputElement | null>(null)
const dragging = ref(false)

function onSelected(event: Event) {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  target.value = ''
  if (file) emit('file', file)
}

function onDrop(event: DragEvent) {
  dragging.value = false
  const file = event.dataTransfer?.files?.[0]
  if (file) emit('file', file)
}
</script>

<template>
  <div
    class="import-dropzone"
    :class="{ 'import-dropzone--active': dragging }"
    @dragover.prevent="dragging = true"
    @dragleave.prevent="dragging = false"
    @drop.prevent="onDrop"
  >
    <input ref="input" type="file" :accept="IMPORT_FILE_ACCEPT" class="import-dropzone-input" data-testid="import-file-input" @change="onSelected" />
    <svg class="import-dropzone-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" stroke-linejoin="round" />
      <path d="M14 3v5h5M9 13h6M9 17h6" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
    <p class="import-dropzone-title">Elige el archivo</p>
    <p class="import-dropzone-hint import-dropzone-hint--desktop">o arrástralo aquí</p>
    <button v-press="0.96" type="button" class="import-dropzone-button" :disabled="disabled" @click="input?.click()">
      Elegir archivo
    </button>
  </div>
</template>

<style scoped src="./importDropzone.css"></style>
