<script setup lang="ts">
import { ref } from 'vue'
import { vPress } from '../../animation/vPress'
import { downloadImportTemplate } from '../../utils/fileImport/downloadTemplate'
import { IMPORT_FILE_ACCEPT } from '../../utils/fileImport/readTable'

// Elegir o arrastrar el archivo. Explica que formatos se reconocen solos.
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
    <p class="import-dropzone-title">Elige un archivo .xlsx o .csv</p>
    <p class="import-dropzone-hint import-dropzone-hint--desktop">o arrástralo aquí</p>
    <button v-press="0.96" type="button" class="import-dropzone-button" :disabled="disabled" @click="input?.click()">
      Elegir archivo
    </button>
  </div>

  <div class="import-help">
    <p class="import-help-title">Qué archivos se reconocen</p>
    <ul class="import-help-list">
      <li>
        <strong>Historial de órdenes P2P de Binance</strong> (Órdenes → P2P → Exportar). Cada orden se registra
        como una transferencia entre tu billetera en USDT y la de bolívares o dólares.
      </li>
      <li>
        <strong>Historial de transacciones de Binance</strong> (Billetera → Historial de transacciones → Exportar).
        Intereses de Earn, Binance Pay y pagos con tarjeta quedan como ingresos y gastos; los pasos entre Spot y Earn
        se saltan porque no cambian tu saldo.
      </li>
      <li>
        <strong>Una planilla de gastos e ingresos</strong> con al menos las columnas <em>Fecha</em> y <em>Monto</em>
        (o <em>Cargo</em> / <em>Abono</em>, como un estado de cuenta del banco).
      </li>
    </ul>
    <p class="import-help-note">
      Las columnas que no tienen un campo propio se guardan en el detalle de cada movimiento, que además indica que
      vino de una importación. Lo que ya registraste antes se salta solo.
    </p>
    <button type="button" class="import-help-link" @click="downloadImportTemplate">Descargar plantilla CSV</button>
  </div>
</template>

<style scoped src="./importDropzone.css"></style>
