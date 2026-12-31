<script setup lang="ts">
import { computed, ref } from 'vue'
import { vPress } from '../../../../animation/vPress'
import type { AnswerParams, TrayItem } from '../../../../services/imports/interfaces/imports.interface'
import type { Wallet } from '../../../../services/wallets/interfaces/wallets.interface'
import { currencyName } from '../../../../utils/fileImport'
import { currencyOf } from './useQuestionText'

// Lo que el archivo no trae: la otra billetera o el monto del otro lado.
const props = defineProps<{ item: TrayItem; wallets: Wallet[]; busy: boolean }>()
const emit = defineEmits<{ answer: [params: Omit<AnswerParams, 'ids'>] }>()

const walletId = ref('')
const amount = ref<number | string>('')

const needsWallet = computed(() => !props.item.walletId || (props.item.kind === 'transfer' && !props.item.counterWalletId))
// El lado sin monto: lo que salio o lo que llego.
const missingSide = computed(() => {
  if (props.item.kind !== 'transfer' || needsWallet.value) return null
  if (props.item.amount === null) return { verb: 'salió', walletId: props.item.walletId }
  if (props.item.counterAmount === null) return { verb: 'llegó', walletId: props.item.counterWalletId }
  return null
})
const sideCurrency = computed(() => currencyOf(props.wallets, missingSide.value?.walletId ?? null))
const ready = computed(() => (needsWallet.value ? walletId.value !== '' : Number(amount.value) > 0))

function save() {
  if (!ready.value) return
  if (needsWallet.value) emit('answer', { action: 'complete', walletId: walletId.value })
  else emit('answer', { action: 'complete', amount: Number(amount.value) })
}
</script>

<template>
  <p class="question-hint">{{ item.reason }}</p>
  <form class="question-options" @submit.prevent="save">
    <select v-if="needsWallet" v-model="walletId" class="question-input" aria-label="Billetera">
      <option value="" disabled>Elige la billetera</option>
      <option v-for="wallet in wallets" :key="wallet.id" :value="wallet.id">{{ wallet.name }} ({{ wallet.currency }})</option>
    </select>
    <label v-else-if="missingSide" class="question-field">
      ¿Cuánto {{ missingSide.verb }} en {{ currencyName(sideCurrency ?? '') }}?
      <input v-model="amount" class="question-input" type="number" inputmode="decimal" min="0" step="any" />
    </label>
    <button v-press="0.97" type="submit" class="question-option" :disabled="busy || !ready">Listo</button>
    <button v-press="0.97" type="button" class="question-option" :disabled="busy" @click="emit('answer', { action: 'ignore' })">
      No lo guardes
    </button>
  </form>
</template>

<style scoped src="./questionCard.css"></style>
