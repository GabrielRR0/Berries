<script setup lang="ts">
import { ref } from 'vue'
import { vPress } from '../../../../animation/vPress'
import { IMPORT_FILE_ACCEPT } from '../../../../utils/fileImport'

// Elegir o arrastrar uno o varios archivos (hasta 10 a la vez).
defineProps<{ disabled?: boolean }>()
const emit = defineEmits<{ files: [files: File[]] }>()

const MAX_FILES = 10

const input = ref<HTMLInputElement | null>(null)
const dragging = ref(false)

function send(list: FileList | null | undefined) {
  const files = Array.from(list ?? []).slice(0, MAX_FILES)
  if (files.length > 0) emit('files', files)
}

function onSelected(event: Event) {
  const target = event.target as HTMLInputElement
  send(target.files)
  target.value = ''
}

function onDrop(event: DragEvent) {
  dragging.value = false
  send(event.dataTransfer?.files)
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
    <input ref="input" type="file" multiple :accept="IMPORT_FILE_ACCEPT" class="import-dropzone-input" data-testid="import-file-input" @change="onSelected" />
    <svg class="import-dropzone-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" stroke-linejoin="round" />
      <path d="M14 3v5h5M9 13h6M9 17h6" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
    <p class="import-dropzone-title">Elige tus archivos</p>
    <p class="import-dropzone-hint import-dropzone-hint--desktop">o arrástralos aquí. Puedes elegir varios</p>
    <button v-press="0.96" type="button" class="import-dropzone-button" :disabled="disabled" @click="input?.click()">
      Elegir archivos
    </button>
  </div>
</template>

<style scoped src="./importDropzone.css"></style>
