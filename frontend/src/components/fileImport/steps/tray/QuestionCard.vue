<script setup lang="ts">
import { computed, ref } from 'vue'
import { vPress } from '../../../../animation/vPress'
import type { Question } from '../../../../composables/fileImport/useImportTray'
import type { AnswerParams } from '../../../../services/imports/interfaces/imports.interface'
import type { Wallet } from '../../../../services/wallets/interfaces/wallets.interface'
import MissingFields from './MissingFields.vue'
import OtherWalletAnswer from './OtherWalletAnswer.vue'
import TrayRow from './TrayRow.vue'
import { questionTitle } from './useQuestionText'

// Una pregunta a la vez: las filas parecidas se responden juntas. Cada respuesta dice con un
// ejemplo que significa, para quien no conoce los terminos.
const props = defineProps<{ question: Question; wallets: Wallet[]; busy: boolean }>()
const emit = defineEmits<{ answer: [params: AnswerParams]; later: [] }>()

const VISIBLE = 2
const showAll = ref(false)
const remember = ref(true)
const WORDS = {
  incoming: {
    plain: 'Es dinero nuevo',
    plainHint: 'Sueldo, un cliente que te pagó, un regalo…',
    own: 'Lo pasé desde otra cuenta mía',
    ownHint: 'Ya era tuyo, solo cambió de lugar',
  },
  outgoing: {
    plain: 'Es un gasto',
    plainHint: 'Pagaste algo o le enviaste dinero a alguien',
    own: 'Lo pasé a otra cuenta mía',
    ownHint: 'Sigue siendo tuyo, solo cambió de lugar',
  },
}
const words = computed(() => WORDS[props.question.type === 'outgoing' ? 'outgoing' : 'incoming'])
const rows = computed(() => (showAll.value ? props.question.items : props.question.items.slice(0, VISIBLE)))
const unexplained = computed(() => props.question.type === 'incoming' || props.question.type === 'outgoing')
const sellHint = computed(() => {
  const wallet = props.wallets.find((entry) => entry.id === props.question.items[0]?.walletId)
  return props.question.type === 'incoming' && wallet?.currency === 'VEF'
})

function send(params: Omit<AnswerParams, 'ids'>) {
  const ids = props.question.items.map((item) => item.id)
  emit('answer', { ids, remember: unexplained.value && remember.value, ...params })
}
</script>

<template>
  <section class="step-card question">
    <h3 class="question-title">{{ questionTitle(question) }}</h3>
    <ul class="tray-rows">
      <TrayRow v-for="item in rows" :key="item.id" :item="item" :wallets="wallets" />
    </ul>
    <button v-if="question.items.length > VISIBLE" type="button" class="step-link" @click="showAll = !showAll">
      {{ showAll ? 'Ver menos' : `Ver los ${question.items.length}` }}
    </button>
    <p v-if="sellHint" class="question-hint">
      ¿Es de vender USDT en Binance? Sube también el archivo de tus ventas y lo relaciono solo.
    </p>

    <MissingFields
      v-if="question.type === 'missing'"
      :item="question.items[0]!"
      :wallets="wallets"
      :busy="busy"
      @answer="send"
    />
    <div v-else-if="question.type === 'duplicate'" class="question-options">
      <button v-press="0.97" type="button" class="question-option" :disabled="busy" @click="send({ action: 'ignore' })">
        Sí, es el mismo
        <span>No lo guardes otra vez</span>
      </button>
      <button v-press="0.97" type="button" class="question-option" :disabled="busy" @click="send({ action: 'keep' })">
        No, es otro
        <span>Guárdalo también</span>
      </button>
    </div>
    <template v-else>
      <div class="question-options">
        <button
          v-press="0.97"
          type="button"
          class="question-option"
          :disabled="busy"
          @click="send({ action: question.type === 'incoming' ? 'income' : 'expense' })"
        >
          {{ words.plain }}
          <span>{{ words.plainHint }}</span>
        </button>
        <OtherWalletAnswer
          :label="words.own"
          :hint="words.ownHint"
          :wallets="wallets.filter((wallet) => wallet.id !== question.items[0]!.walletId)"
          :busy="busy"
          @choose="(walletId) => send({ action: 'transfer', walletId })"
        />
        <button v-press="0.97" type="button" class="question-option" :disabled="busy" @click="send({ action: 'ignore' })">
          No lo guardes
          <span>No quiero tenerlo en Berry</span>
        </button>
      </div>
      <label class="question-remember">
        <input v-model="remember" type="checkbox" />
        La próxima vez, responde esto por mí
      </label>
    </template>

    <button type="button" class="step-link" :disabled="busy" @click="emit('later')">No sé, lo veo después</button>
  </section>
</template>

<style scoped src="../../shared/stepLayout.css"></style>
<style scoped src="./questionCard.css"></style>
