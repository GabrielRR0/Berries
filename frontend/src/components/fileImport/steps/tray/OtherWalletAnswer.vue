<script setup lang="ts">
import { ref } from 'vue'
import { useCollapseTransition } from '../../../../animation/useCollapseTransition'
import { vPress } from '../../../../animation/vPress'
import type { Wallet } from '../../../../services/wallets/interfaces/wallets.interface'

// "Es de otra cuenta mia": al tocarlo se abren las billeteras.
defineProps<{ label: string; hint: string; wallets: Wallet[]; busy: boolean }>()
defineEmits<{ choose: [walletId: string] }>()

const open = ref(false)
const collapse = useCollapseTransition()
</script>

<template>
  <button v-press="0.97" type="button" class="question-option" :aria-expanded="open" :disabled="busy" @click="open = !open">
    {{ label }}
    <span>{{ hint }}</span>
  </button>
  <Transition :css="false" @enter="collapse.onEnter" @leave="collapse.onLeave">
    <div v-if="open" class="question-wallets">
      <button
        v-for="wallet in wallets"
        :key="wallet.id"
        v-press="0.97"
        type="button"
        class="question-wallet"
        :disabled="busy"
        @click="$emit('choose', wallet.id)"
      >
        {{ wallet.name }} <span>{{ wallet.currency }}</span>
      </button>
      <p v-if="wallets.length === 0" class="question-hint">No tienes otra cuenta en Berry. Créala en «Billeteras» y vuelve: esto no se pierde.</p>
    </div>
  </Transition>
</template>

<style scoped src="./questionCard.css"></style>
