<script setup lang="ts">
import { ref } from 'vue'
import { BANKS } from '../../../../composables/fileImport/useImportFlow'
import type { TrayBatch } from '../../../../services/imports/interfaces/imports.interface'

// Los archivos subidos: quitar lo pendiente o deshacer lo guardado. Se pide un segundo toque.
defineProps<{ batches: TrayBatch[]; busy: boolean }>()
const emit = defineEmits<{ discard: [id: string]; undo: [id: string] }>()

const asking = ref('')

const bankName = (source: string) => BANKS.find((bank) => bank.profiles.includes(source))?.name ?? 'Archivo'
const uploadedOn = (iso: string) => new Date(iso).toLocaleDateString('es', { day: 'numeric', month: 'short' })

function tap(kind: 'discard' | 'undo', id: string) {
  if (asking.value !== `${kind}:${id}`) {
    asking.value = `${kind}:${id}`
    return
  }
  asking.value = ''
  if (kind === 'undo') emit('undo', id)
  else emit('discard', id)
}
</script>

<template>
  <section class="tray-section">
    <h3 class="tray-section-title">Archivos que subiste</h3>
    <ul class="tray-files">
      <li v-for="batch in batches" :key="batch.id">
        <span class="tray-file-name">{{ bankName(batch.source) }} · {{ uploadedOn(batch.createdAt) }}</span>
        <span class="tray-file-meta">{{ batch.pending }} sin guardar · {{ batch.confirmed }} guardados</span>
        <span class="tray-file-actions">
          <button v-if="batch.confirmed > 0" type="button" class="tray-row-remove" :disabled="busy" @click="tap('undo', batch.id)">
            {{ asking === `undo:${batch.id}` ? '¿Seguro? Deshacer' : 'Deshacer lo guardado' }}
          </button>
          <button v-if="batch.pending > 0" type="button" class="tray-row-remove" :disabled="busy" @click="tap('discard', batch.id)">
            {{ asking === `discard:${batch.id}` ? '¿Seguro? Borrar' : 'Borrar lo no guardado' }}
          </button>
        </span>
      </li>
    </ul>
  </section>
</template>

<style scoped src="./trayStep.css"></style>
