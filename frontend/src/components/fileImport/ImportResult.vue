<script setup lang="ts">
import { computed } from 'vue'
import { vPress } from '../../animation/vPress'
import type { ImportOutcome } from '../../composables/fileImport/useFileImport'
import { referenceLabel } from '../../utils/fileImport/formatImport'
import { groupByReason } from '../../utils/fileImport/importSummary'

// Resumen al terminar: cuantas se importaron y, de las que no, cuales y por que (agrupadas por
// motivo: un estado de cuenta puede saltar cientos de filas por la misma razon).
const props = defineProps<{ outcome: ImportOutcome }>()
const failedGroups = computed(() => groupByReason(props.outcome.failed))
const skippedGroups = computed(() => groupByReason(props.outcome.skipped))
// Hasta este numero de filas por motivo se listan abiertas; mas, quedan plegadas.
const OPEN_LIMIT = 5
defineEmits<{ again: []; finish: [] }>()
</script>

<template>
  <section class="import-result">
    <h2 class="import-result-title">
      {{ outcome.failed.length === 0 ? 'Importación terminada' : 'Importación terminada con problemas' }}
    </h2>
    <p class="import-result-file">{{ outcome.fileName }}</p>

    <ul class="import-result-counts">
      <li>
        <strong>{{ outcome.imported.length }}</strong>
        <span>importadas</span>
      </li>
      <li>
        <strong>{{ outcome.skipped.length }}</strong>
        <span>saltadas</span>
      </li>
      <li :class="{ 'import-result-count--bad': outcome.failed.length > 0 }">
        <strong>{{ outcome.failed.length }}</strong>
        <span>con error</span>
      </li>
    </ul>

    <p v-if="outcome.interrupted" class="import-result-note">
      Saliste de la pantalla antes de terminar: lo que faltaba no se importó. Vuelve a cargar el archivo y lo ya
      importado se saltará solo.
    </p>

    <div v-if="outcome.failed.length > 0" class="import-result-group import-result-group--bad">
      <h3>No se pudieron importar</h3>
      <div v-for="group in failedGroups" :key="group.reason" class="import-result-reason-group">
        <p class="import-result-reason">{{ group.reason }}</p>
        <details :open="group.items.length <= OPEN_LIMIT">
          <summary>{{ group.items.length }} {{ group.items.length === 1 ? 'fila' : 'filas' }}</summary>
          <ul>
            <li v-for="item in group.items" :key="`f-${item.line}`" class="import-result-line">
              Fila {{ item.line }} · {{ item.label }}<template v-if="referenceLabel(item.reference)"> · {{ referenceLabel(item.reference) }}</template>
            </li>
          </ul>
        </details>
      </div>
      <p class="import-result-hint">Corrige lo indicado y vuelve a cargar el archivo: lo ya importado se saltará solo.</p>
    </div>

    <div v-if="outcome.skipped.length > 0" class="import-result-group">
      <h3>Saltadas</h3>
      <div v-for="group in skippedGroups" :key="group.reason" class="import-result-reason-group">
        <p class="import-result-reason">{{ group.reason }}</p>
        <details :open="group.items.length <= OPEN_LIMIT">
          <summary>{{ group.items.length }} {{ group.items.length === 1 ? 'fila' : 'filas' }}</summary>
          <ul>
            <li v-for="item in group.items" :key="`s-${item.line}`" class="import-result-line">
              Fila {{ item.line }} · {{ item.label }}<template v-if="referenceLabel(item.reference)"> · {{ referenceLabel(item.reference) }}</template>
            </li>
          </ul>
        </details>
      </div>
    </div>

    <div class="import-result-actions">
      <button v-press="0.96" type="button" class="import-result-secondary" @click="$emit('again')">Importar otro archivo</button>
      <button v-press="0.96" type="button" class="import-result-primary" @click="$emit('finish')">Ver movimientos</button>
    </div>
  </section>
</template>

<style scoped src="./importResult.css"></style>
