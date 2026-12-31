<script setup lang="ts">
import { computed } from 'vue'
import { useFadeTransition } from '../../../../animation/useFadeTransition'
import { vPress } from '../../../../animation/vPress'
import type { ImportTray } from '../../../../composables/fileImport/useImportTray'
import type { Wallet } from '../../../../services/wallets/interfaces/wallets.interface'
import QuestionCard from './QuestionCard.vue'
import ReadyList from './ReadyList.vue'
import TrayFiles from './TrayFiles.vue'

// Paso 4: revisar juntos. Nada toca los saldos hasta tocar "Guardar". Con `example` son datos
// inventados: se ve y se toca igual, pero no se guarda nada.
const props = defineProps<{ tray: ImportTray; wallets: Wallet[]; problems: string[]; example?: boolean }>()
defineEmits<{ another: []; finish: []; settings: []; balance: [] }>()

const fade = useFadeTransition()
const ready = computed(() => props.tray.ready.value.length)
const open = computed(() => props.tray.pending.value - ready.value)
// Recien guardado: lo que sigue es cuadrar los saldos.
const offerBalance = computed(() => ready.value === 0 && props.tray.savedWallets.value.length > 0)
const postponed = computed(() => open.value > 0 && !props.tray.question.value)
const title = computed(() => {
  if (props.tray.pending.value === 0) return 'No queda nada pendiente'
  return open.value > 0 ? 'Revisemos juntos' : 'Todo listo para guardar'
})
</script>

<template>
  <div class="step">
    <p v-if="example" class="tray-warning">Esto es un ejemplo con datos inventados. Toca lo que quieras: nada se guarda.</p>
    <h2 class="step-title">{{ title }}</h2>
    <p v-if="open > 0" class="step-text">
      Entendí {{ ready }} de {{ tray.pending.value }}. Me ayudas con {{ open }}. Nada cambia en tus cuentas hasta que toques «Guardar».
    </p>
    <p v-if="problems.length > 0" class="tray-warning">Revisa antes de guardar: {{ problems.join('; ') }}.</p>
    <p v-if="tray.matched.value > 0" class="tray-note">
      {{ tray.matched.value === 1 ? '1 movimiento de tu banco ya va' : `${tray.matched.value} movimientos de tu banco ya van` }}
      dentro de tus ventas y compras de Binance, para no contar dos veces.
    </p>
    <p v-if="tray.registered.value > 0" class="tray-note">{{ tray.registered.value === 1 ? '1 ya lo tenías en Berry: no se repite.' : `${tray.registered.value} ya los tenías en Berry: no se repiten.` }}</p>

    <Transition :css="false" mode="out-in" @before-enter="fade.onBeforeEnter" @enter="fade.onEnter" @leave="fade.onLeave">
      <QuestionCard
        v-if="tray.question.value"
        :key="tray.question.value.key"
        :question="tray.question.value"
        :wallets="wallets"
        :busy="tray.busy.value"
        @answer="tray.answer"
        @later="tray.postpone(tray.question.value!.key)"
      />
    </Transition>
    <button v-if="postponed" type="button" class="step-link" @click="tray.reviewPostponed()">
      Ver los {{ open }} que dejé para después
    </button>

    <ReadyList
      v-if="ready > 0"
      :items="tray.ready.value"
      :wallets="wallets"
      :busy="tray.busy.value"
      @remove="(id) => tray.answer({ ids: [id], action: 'ignore' })"
    />
    <TrayFiles
      v-if="tray.tray.value.batches.length > 0"
      :batches="tray.tray.value.batches"
      :busy="tray.busy.value"
      @discard="tray.discard"
      @undo="tray.undo"
    />

    <!-- Fijo solo cuando no hay pregunta: si no, taparia sus opciones. -->
    <div class="tray-actions" :class="{ 'tray-actions--fixed': !tray.question.value }">
      <button v-if="ready > 0" v-press="0.97" type="button" class="step-primary" :disabled="tray.busy.value" @click="tray.confirm">
        {{ tray.busy.value ? 'Un momento…' : `Guardar ${ready} ${ready === 1 ? 'movimiento' : 'movimientos'}` }}
      </button>
      <button v-else-if="offerBalance" v-press="0.97" type="button" class="step-primary" @click="$emit('balance')">
        Cuadrar mis saldos
      </button>
      <button v-else v-press="0.97" type="button" class="step-primary" @click="$emit('finish')">
        {{ example ? 'Usar mis archivos' : 'Ver mis movimientos' }}
      </button>
      <p v-if="ready > 0" class="tray-note">Hasta que lo toques, tus saldos no cambian.</p>
      <!-- En el ejemplo, sin nada por guardar, el boton de arriba ya sale. -->
      <button v-if="example && ready > 0" type="button" class="step-link" @click="$emit('finish')">Salir del ejemplo</button>
      <template v-else-if="!example">
        <button v-if="offerBalance" type="button" class="step-link" @click="$emit('finish')">Ver mis movimientos</button>
        <button type="button" class="step-link" @click="$emit('another')">Subir otro archivo</button>
        <button type="button" class="step-link" @click="$emit('settings')">Cambiar cómo importo</button>
      </template>
    </div>
  </div>
</template>

<style scoped src="../../shared/stepLayout.css"></style>
<style scoped src="./trayStep.css"></style>
