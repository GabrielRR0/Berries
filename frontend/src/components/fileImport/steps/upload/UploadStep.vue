<script setup lang="ts">
import type { BankOption } from '../../../../composables/fileImport/useImportFlow'
import { downloadImportTemplate } from '../../../../utils/fileImport'
import LoadingIndicator from '../../../ui/LoadingIndicator.vue'
import ImportDropzone from './ImportDropzone.vue'

// Paso 3: subir el archivo del banco elegido, con la forma de conseguirlo a la vista.
defineProps<{ bank: BankOption; reading: boolean; fileName: string }>()
defineEmits<{ files: [files: File[]]; changeBank: [] }>()
</script>

<template>
  <div class="step">
    <h2 class="step-title">Sube tu archivo de {{ bank.id === 'sheet' ? 'movimientos' : bank.name }}</h2>
    <div v-if="reading" class="upload-reading">
      <LoadingIndicator label="Leyendo el archivo…" />
      <p class="step-text">{{ fileName }}</p>
    </div>
    <template v-else>
      <ImportDropzone @files="$emit('files', $event)" />
      <section class="step-card">
        <h3 class="upload-help-title">¿Cómo lo consigo?</h3>
        <ol class="upload-help-list">
          <li v-for="line in bank.howTo" :key="line">{{ line }}</li>
        </ol>
        <button v-if="bank.id === 'sheet'" type="button" class="step-link" @click="downloadImportTemplate">Descargar plantilla</button>
      </section>
      <p class="upload-privacy">El archivo se lee en tu dispositivo: no se sube ni se guarda.</p>
      <button type="button" class="step-link" @click="$emit('changeBank')">Es otro banco</button>
    </template>
  </div>
</template>

<style scoped src="../../shared/stepLayout.css"></style>
<style scoped src="./uploadStep.css"></style>
