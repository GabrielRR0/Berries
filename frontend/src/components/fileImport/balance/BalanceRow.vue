<script setup lang="ts">
import { computed, ref } from 'vue'
import { vPress } from '../../../animation/vPress'
import type { StatementEnd } from '../../../composables/fileImport/useBalanceCheck'
import type { Wallet } from '../../../services/wallets/interfaces/wallets.interface'
import { formatCurrency } from '../../../utils/formatters/formatCurrency'
import { balanceGap } from '../../../utils/wallets/balanceGap'

// Una cuenta: cuanto dice Berry, cuanto hay de verdad y la diferencia.
const props = defineProps<{ wallet: Wallet; statement?: StatementEnd; saving: boolean; done: boolean }>()
defineEmits<{ save: [balance: number] }>()

const real = ref<number | string>('')
const gap = computed(() => balanceGap(props.wallet.balance, real.value, props.wallet.currency))
const changes = computed(() => gap.value !== null && !gap.value.startsWith('Cuadra'))
const money = (amount: number) => formatCurrency(amount, props.wallet.currency)
const day = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString('es', { day: 'numeric', month: 'short' })
</script>

<template>
  <form class="balance-row" @submit.prevent="changes && $emit('save', Number(real))">
    <p class="balance-name">
      <span>{{ wallet.name }}</span>
      <span>Berry: {{ money(wallet.balance) }}</span>
    </p>
    <p v-if="done" class="balance-done">Listo, quedó cuadrado.</p>
    <template v-else>
      <label class="balance-field">
        ¿Cuánto tienes de verdad hoy?
        <input v-model="real" class="balance-input" type="number" inputmode="decimal" min="0" step="any" />
      </label>
      <p v-if="statement" class="balance-hint">
        Tu estado de cuenta terminaba el {{ day(statement.until) }} en {{ money(statement.balance) }}.
        <button type="button" class="balance-use" @click="real = statement.balance">Usar ese</button>
      </p>
      <p v-if="gap" class="balance-hint">{{ gap }}</p>
      <button v-if="changes" v-press="0.97" type="submit" class="balance-save" :disabled="saving">
        {{ saving ? 'Un momento…' : 'Cuadrar' }}
      </button>
    </template>
  </form>
</template>

<style scoped src="./balance.css"></style>
