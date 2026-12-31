<script setup lang="ts">
import { computed } from 'vue'
import { vPress } from '../../../../animation/vPress'
import type { BankOption, WalletQuestion } from '../../../../composables/fileImport/useImportFlow'
import type { Wallet } from '../../../../services/wallets/interfaces/wallets.interface'
import type { P2pWallets } from '../../../../utils/fileImport'

// Paso 2: en que billetera se guarda. Viene elegida cuando no hay duda.
const props = defineProps<{
  bank: BankOption
  wallets: Wallet[]
  p2pWallets: P2pWallets
  suggestedWallet: (currency: string, hints: string[]) => string
}>()
const emit = defineEmits<{
  choose: [currency: string, walletId: string]
  chooseP2p: [side: keyof P2pWallets, walletId: string]
  next: []
}>()

function optionsFor(question: WalletQuestion): Wallet[] {
  return props.wallets.filter((wallet) => (question.kind === 'currency' ? wallet.currency === question.currency : wallet.currency !== 'USDT'))
}

function selectedFor(question: WalletQuestion): string {
  return question.kind === 'currency' ? props.suggestedWallet(question.currency, question.hints) : props.p2pWallets[question.side]
}

function pick(question: WalletQuestion, walletId: string) {
  if (question.kind === 'currency') emit('choose', question.currency, walletId)
  else emit('chooseP2p', question.side, walletId)
}

const unanswered = computed(() => props.bank.questions.some((question) => !selectedFor(question)))
</script>

<template>
  <div class="step">
    <section v-for="question in bank.questions" :key="question.title" class="wallet-question">
      <h2 class="step-title">{{ question.title }}</h2>
      <div v-if="optionsFor(question).length > 0" class="wallet-options" role="radiogroup" :aria-label="question.title">
        <button
          v-for="wallet in optionsFor(question)"
          :key="wallet.id"
          v-press="0.97"
          type="button"
          role="radio"
          class="wallet-option"
          :class="{ 'wallet-option--selected': selectedFor(question) === wallet.id }"
          :aria-checked="selectedFor(question) === wallet.id"
          @click="pick(question, wallet.id)"
        >
          {{ wallet.name }} <span>{{ wallet.currency }}</span>
        </button>
      </div>
      <p v-else class="step-text">
        No tienes una billetera en {{ question.kind === 'currency' ? question.currency : 'otra moneda' }}.
        <RouterLink :to="{ name: 'cuentas' }">Crear una</RouterLink>
      </p>
    </section>
    <p v-if="unanswered" class="step-text">Puedes seguir sin elegir: te lo preguntaré otra vez al revisar.</p>
    <button v-press="0.97" type="button" class="step-primary" @click="$emit('next')">Continuar</button>
  </div>
</template>

<style scoped src="../../shared/stepLayout.css"></style>
<style scoped src="./walletStep.css"></style>
