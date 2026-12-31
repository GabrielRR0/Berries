<script setup lang="ts">
import { vPress } from '../../../../animation/vPress'
import { BANKS } from '../../../../composables/fileImport/useImportFlow'
import type { BankOption } from '../../../../composables/fileImport/useImportFlow'
import type { ImportDraft } from '../../../../utils/importDraft'
import DraftCard from './DraftCard.vue'

// Paso 1: de donde son los movimientos. Tocar una tarjeta ya avanza.
defineProps<{ selected: BankOption | null; draft: ImportDraft | null }>()
defineEmits<{ choose: [bank: BankOption]; resume: []; discard: [] }>()
</script>

<template>
  <div class="step">
    <DraftCard v-if="draft" :draft="draft" @resume="$emit('resume')" @discard="$emit('discard')" />
    <h2 class="step-title">¿De dónde son tus movimientos?</h2>
    <p class="step-text">Si tienes varios, empieza por uno. Después puedes subir los demás.</p>
    <ul class="bank-list">
      <li v-for="bank in BANKS" :key="bank.id">
        <button
          v-press="0.97"
          type="button"
          class="bank-card"
          :class="{ 'bank-card--selected': selected?.id === bank.id }"
          @click="$emit('choose', bank)"
        >
          <span class="bank-name">{{ bank.name }}</span>
          <span class="bank-format">{{ bank.format }}</span>
        </button>
      </li>
    </ul>
  </div>
</template>

<style scoped src="../../shared/stepLayout.css"></style>
<style scoped src="./bankStep.css"></style>
