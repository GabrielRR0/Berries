<script setup lang="ts">
import { toRef } from 'vue'
import { useImportPreview } from '../../../../composables/fileImport/useImportPreview'
import { useListStaggerTransition } from '../../../../animation/useListStaggerTransition'
import type { PlannedRow } from '../../../../utils/fileImport'
import { currencyName, plannedAmounts, referenceLabel, rowDate } from '../../../../utils/fileImport'
import PillToggle from '../../../ui/PillToggle.vue'

// Lista de filas con lo que pasara con cada una: se importa, se salta (y por que) o tiene un aviso.
const props = defineProps<{ planned: PlannedRow[]; disabled?: boolean }>()
const emit = defineEmits<{ amount: [rowId: string, value: number | null] }>()

function onAmount(rowId: string, event: Event) {
  const raw = (event.target as HTMLInputElement).value.replace(',', '.')
  emit('amount', rowId, raw.trim() === '' ? null : Number(raw))
}

const preview = useImportPreview(toRef(props, 'planned'))
const list = useListStaggerTransition()

function onLeave(el: Element, done: () => void) {
  if (preview.animateLeave()) list.onLeave(el, done)
  else done()
}
</script>

<template>
  <section class="import-preview">
    <div class="import-preview-filters">
      <PillToggle :options="preview.options.value" :model-value="preview.filter.value" @update:model-value="preview.setFilter" />
    </div>

    <TransitionGroup
      tag="ul"
      class="import-preview-list"
      :css="false"
      appear
      @before-enter="list.onBeforeEnter"
      @enter="list.onEnter"
      @leave="onLeave"
    >
      <li
        v-for="(entry, index) in preview.visible.value"
        :key="entry.row.id"
        :data-order="index"
        class="import-row"
        :class="{ 'import-row--skip': !entry.operation, 'import-row--warning': entry.warning || entry.notice }"
      >
        <div class="import-row-main">
          <span class="import-row-label">{{ entry.row.label }}</span>
          <span class="import-row-amount">{{ plannedAmounts(entry) }}</span>
        </div>
        <div class="import-row-meta">
          <span>
            Fila {{ entry.row.line }} · {{ rowDate(entry.row) }}<template v-if="referenceLabel(entry.row.reference)">
              · {{ referenceLabel(entry.row.reference) }}</template
            >
          </span>
          <span class="import-row-status">{{ entry.operation ? 'Se importa' : 'Se salta' }}</span>
        </div>
        <label v-if="entry.amountInput" class="import-row-amount-input">
          <span>¿Cuántos {{ currencyName(entry.amountInput.currency) }} {{ entry.amountInput.verb }}?</span>
          <input
            type="text"
            inputmode="decimal"
            :value="entry.amountInput.value ?? ''"
            :placeholder="`Monto en ${entry.amountInput.currency}`"
            :disabled="disabled"
            @change="onAmount(entry.row.id, $event)"
          />
        </label>
        <p v-if="entry.skipReason" class="import-row-reason">{{ entry.skipReason }}</p>
        <p v-if="entry.warning" class="import-row-reason">{{ entry.warning }}</p>
        <p v-if="entry.notice" class="import-row-reason">{{ entry.notice }}</p>
        <details class="import-row-detail">
          <summary>Detalle que se guarda</summary>
          <p>{{ entry.row.detail || 'Sin columnas adicionales' }}</p>
        </details>
      </li>
    </TransitionGroup>

    <button v-if="preview.hiddenCount.value > 0" type="button" class="import-preview-more" @click="preview.showMore">
      Mostrar más ({{ preview.hiddenCount.value }} restantes)
    </button>
  </section>
</template>

<style scoped src="./importPreview.css"></style>
