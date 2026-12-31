<script setup lang="ts">
import type { ImportRule } from '../../../services/imports/interfaces/imports.interface'
import type { Wallet } from '../../../services/wallets/interfaces/wallets.interface'

// Lo que Berry responde solo: "cuando llegue esto, hago esto". Se puede olvidar.
const props = defineProps<{ rules: ImportRule[]; wallets: Wallet[]; busy: boolean }>()
defineEmits<{ forget: [id: string] }>()

const ANSWERS: Record<string, string> = { income: 'Es dinero nuevo', expense: 'Es un gasto', ignore: 'No lo guardo' }

function answer(rule: ImportRule): string {
  if (rule.action !== 'transfer') return ANSWERS[rule.action] ?? rule.action
  const name = props.wallets.find((wallet) => wallet.id === rule.walletId)?.name ?? 'otra cuenta'
  return rule.kind === 'income' ? `Viene de ${name}` : `Va a ${name}`
}
</script>

<template>
  <section class="options-block">
    <h3 class="options-question">Lo que respondo por ti</h3>
    <p v-if="rules.length === 0" class="options-hint">
      Nada todavía. Aparece aquí cuando marcas «La próxima vez, responde esto por mí».
    </p>
    <ul v-else class="remembered">
      <li v-for="rule in rules" :key="rule.id">
        <span class="remembered-text">«{{ rule.pattern }}» → <strong>{{ answer(rule) }}</strong></span>
        <button type="button" class="options-link" :disabled="busy" @click="$emit('forget', rule.id)">Olvidar</button>
      </li>
    </ul>
  </section>
</template>

<style scoped src="./settings.css"></style>
