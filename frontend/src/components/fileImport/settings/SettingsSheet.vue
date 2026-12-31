<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useImportOptions } from '../../../composables/fileImport/useImportOptions'
import type { SkippableGroup, Tray } from '../../../services/imports/interfaces/imports.interface'
import type { Wallet } from '../../../services/wallets/interfaces/wallets.interface'
import BottomSheet from '../../ui/BottomSheet.vue'
import RememberedAnswers from './RememberedAnswers.vue'

// Tres preguntas, todas ya contestadas con lo recomendado: nadie tiene que abrir esto.
defineProps<{ wallets: Wallet[] }>()
const emit = defineEmits<{ close: []; saved: [tray: Tray] }>()

const { options, rules, busy, load, save, forget, toggleGroup, reset } = useImportOptions()
onMounted(load)

const SKIPPABLE: { id: SkippableGroup; label: string; hint: string }[] = [
  { id: 'interest', label: 'Ganancias pequeñas de Binance', hint: 'Los intereses de centavos que paga cada día' },
  { id: 'card', label: 'Compras con la tarjeta Binance', hint: '' },
  { id: 'binance_pay', label: 'Pagos con Binance Pay', hint: '' },
  { id: 'bank_fee', label: 'Comisiones del banco', hint: 'Ojo: tu saldo quedará distinto al de tu banco' },
]
const DAYS = [
  { value: 0, label: 'Solo el mismo día' },
  { value: 1, label: 'Hasta 1 día (recomendado)' },
  { value: 3, label: 'Hasta 3 días' },
]
const fromDate = computed({
  get: () => options.value.sinceDate ?? '',
  set: (value: string) => (options.value = { ...options.value, sinceDate: value || null }),
})

async function apply() {
  const tray = await save()
  if (!tray) return
  emit('saved', tray)
  emit('close')
}
</script>

<template>
  <BottomSheet title="Cómo importo" @close="emit('close')">
    <section class="options-block">
      <h3 class="options-question">¿Desde qué fecha guardo?</h3>
      <p class="options-hint">Déjalo vacío para traer todo lo que venga en el archivo.</p>
      <input v-model="fromDate" class="options-input" type="date" aria-label="Desde qué fecha" />
    </section>

    <section class="options-block">
      <h3 class="options-question">¿Hay algo que no quieras guardar?</h3>
      <label v-for="item in SKIPPABLE" :key="item.id" class="options-check">
        <input
          type="checkbox"
          :checked="options.skipGroups.includes(item.id)"
          @change="toggleGroup(item.id, ($event.target as HTMLInputElement).checked)"
        />
        <span>{{ item.label }}<small v-if="item.hint">{{ item.hint }}</small></span>
      </label>
    </section>

    <section class="options-block">
      <h3 class="options-question">Cuando vendes USDT, ¿cuánto tarda en llegar al banco?</h3>
      <p class="options-hint">Sirve para saber que las dos cosas son la misma y no contarla dos veces.</p>
      <label v-for="item in DAYS" :key="item.value" class="options-check">
        <input v-model="options.matchDays" type="radio" name="match-days" :value="item.value" />
        <span>{{ item.label }}</span>
      </label>
    </section>

    <RememberedAnswers :rules="rules" :wallets="wallets" :busy="busy" @forget="forget" />

    <button type="button" class="options-save" :disabled="busy" @click="apply">Guardar opciones</button>
    <button type="button" class="options-link" :disabled="busy" @click="reset">Volver a lo recomendado</button>
  </BottomSheet>
</template>

<style scoped src="./settings.css"></style>
