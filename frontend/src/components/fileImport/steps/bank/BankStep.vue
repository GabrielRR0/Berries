<script setup lang="ts">
import { vPress } from '../../../../animation/vPress'
import { BANKS } from '../../../../composables/fileImport/useImportFlow'
import type { BankOption } from '../../../../composables/fileImport/useImportFlow'
import PendingCard from './PendingCard.vue'

// Paso 1: de donde son los movimientos. Tocar una tarjeta ya avanza. Abajo: pedir un banco que
// no esta y cambiar como se importa.
defineProps<{ selected: BankOption | null; pending: number; hasImports: boolean; newBanks: string[] }>()
defineEmits<{ choose: [bank: BankOption]; review: []; requestBank: []; settings: []; example: []; balance: [] }>()
</script>

<template>
  <div class="step">
    <PendingCard v-if="hasImports" :pending="pending" @open="$emit('review')" />
    <p v-if="newBanks.length > 0" class="step-card">¡Ya puedes importar {{ newBanks.join(', ') }}! Elige «Otro banco o Excel».</p>
    <h2 class="step-title">¿De dónde son tus movimientos?</h2>
    <p class="step-text">Si tienes varios, empieza por uno. Después puedes subir los demás.</p>
    <button type="button" class="step-link" @click="$emit('example')">¿Primera vez? Probar con un ejemplo</button>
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
    <button type="button" class="step-link" @click="$emit('requestBank')">¿No está tu banco? Pídelo</button>
    <button v-if="hasImports" type="button" class="step-link" @click="$emit('balance')">Cuadrar mis saldos</button>
    <button type="button" class="step-link" @click="$emit('settings')">Cambiar cómo importo</button>
  </div>
</template>

<style scoped src="../../shared/stepLayout.css"></style>
<style scoped src="./bankStep.css"></style>
