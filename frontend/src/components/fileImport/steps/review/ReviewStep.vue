<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { vPress } from '../../../../animation/vPress'
import type { useFileImport } from '../../../../composables/fileImport/useFileImport'
import { currencyName, isoDateLabel, money, movementTotalLines, needsGroupToggles } from '../../../../utils/fileImport'
import ImportGroupToggles from './ImportGroupToggles.vue'
import ImportPreview from './ImportPreview.vue'
import ImportWalletPicker from './ImportWalletPicker.vue'
import ReviewSection from './ReviewSection.vue'
import { useReviewSummaries } from './useReviewSummaries'

// Paso 4: una frase con lo que va a pasar y un boton. Lo demas se abre solo si hace falta.
const props = defineProps<{ importer: ReturnType<typeof useFileImport> }>()

const importing = computed(() => props.importer.phase.value === 'importing')
const summary = computed(() => props.importer.summary.value)
const totals = computed(() => movementTotalLines(summary.value))
const count = computed(() => summary.value.toImport)
const noun = computed(() => (count.value === 1 ? 'movimiento' : 'movimientos'))

const { walletSummary, groupSummary } = useReviewSummaries({
  currencies: () => props.importer.currencies.value,
  wallets: () => props.importer.wallets.value,
  choice: () => props.importer.choice.value,
  p2pSides: () => props.importer.p2pSides.value,
  p2pWallets: () => props.importer.p2pWallets.value,
  groups: () => props.importer.groups.value,
})

// Se abre sola la parte que necesita una respuesta.
const open = ref<'wallets' | 'groups' | 'rows' | null>(null)
watch(
  () => [props.importer.missingWallets.value.length, summary.value.missingAmounts],
  ([wallets, amounts]) => {
    if (wallets) open.value = 'wallets'
    else if (amounts) open.value = 'rows'
  },
  { immediate: true },
)
const toggle = (section: 'wallets' | 'groups' | 'rows') => (open.value = open.value === section ? null : section)
</script>

<template>
  <div class="step">
    <p class="review-source">
      {{ importer.parsed.value?.title }}
      <template v-if="summary.firstDate">· del {{ isoDateLabel(summary.firstDate) }} al {{ isoDateLabel(summary.lastDate) }}</template>
      <template v-if="importer.parsed.value?.check?.ok"> · cuadra con tu banco ✓</template>
    </p>
    <h2 class="step-title">
      {{ count > 0 ? `Voy a guardar ${count} ${noun}` : 'No hay nada nuevo que guardar' }}
    </h2>

    <ul v-if="totals.length > 0 || summary.flows.length > 0" class="review-totals">
      <li v-for="total in totals" :key="total.title">
        <span>{{ total.title }}</span>
        <strong>{{ total.amounts }}</strong>
      </li>
      <li v-for="flow in summary.flows" :key="`${flow.from}-${flow.to}`">
        <span>{{ flow.count }} × {{ currencyName(flow.from) }} → {{ currencyName(flow.to) }}</span>
        <strong>{{ money(flow.sent + flow.fees, flow.from) }} → {{ money(flow.received, flow.to) }}</strong>
      </li>
    </ul>
    <p v-if="summary.duplicates > 0" class="step-text">{{ summary.duplicates }} ya estaban registrados: no se repiten.</p>

    <p v-if="importer.parsed.value?.check && !importer.parsed.value.check.ok" class="review-warning">
      Revisa antes de guardar: {{ importer.parsed.value.check.problems.join('; ') }}.
    </p>
    <p v-if="summary.missingAmounts > 0" class="review-warning">
      Falta el monto de {{ summary.missingAmounts }} órdenes P2P: escríbelo abajo, en "Ver los movimientos".
    </p>
    <p v-if="summary.warnings > 0" class="review-warning">
      {{ summary.warnings }} quedarían sin saldo suficiente según lo que hay en Berry. Se intentan igual.
    </p>

    <ReviewSection
      v-if="importer.currencies.value.length > 0"
      title="Billeteras"
      :summary="walletSummary"
      :open="open === 'wallets'"
      @toggle="toggle('wallets')"
    >
      <ImportWalletPicker
        :currencies="importer.currencies.value"
        :wallets="importer.wallets.value"
        :choice="importer.choice.value"
        :p2p-sides="importer.p2pSides.value"
        :p2p-wallets="importer.p2pWallets.value"
        :disabled="importing"
        @choose="importer.chooseWallet"
        @choose-p2p="importer.chooseP2pWallet"
      />
    </ReviewSection>

    <ReviewSection
      v-if="needsGroupToggles(importer.groups.value)"
      title="Qué traigo"
      :summary="groupSummary"
      :open="open === 'groups'"
      @toggle="toggle('groups')"
    >
      <ImportGroupToggles :groups="importer.groups.value" :disabled="importing" @toggle="importer.toggleGroup" />
    </ReviewSection>

    <ReviewSection
      title="Los movimientos"
      :summary="`${summary.total} en el archivo`"
      action="Ver"
      :open="open === 'rows'"
      @toggle="toggle('rows')"
    >
      <ImportPreview :planned="importer.planned.value" :disabled="importing" @amount="importer.setManualAmount" />
    </ReviewSection>

    <div class="review-actions">
      <p class="review-note" aria-live="polite">
        <template v-if="importing">
          Guardando {{ importer.progress.value.done }} de {{ importer.progress.value.total }}…
          <template v-if="importer.throttled.value">Pausa de unos segundos, sigue sola.</template>
        </template>
        <template v-else>Hasta que toques el botón, tus saldos no cambian.</template>
      </p>
      <button v-press="0.97" type="button" class="step-primary" :disabled="!importer.canImport.value" @click="importer.runImport">
        {{ importing ? 'Guardando…' : `Guardar ${count} ${noun}` }}
      </button>
      <button type="button" class="step-link" :disabled="importing" @click="importer.reset">Subir otro archivo</button>
    </div>
  </div>
</template>

<style scoped src="../../shared/stepLayout.css"></style>
<style scoped src="./reviewStep.css"></style>
