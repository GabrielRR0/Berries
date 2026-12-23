<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useFadeTransition } from '../../animation/useFadeTransition'
import { vPress } from '../../animation/vPress'
import { useFileImport } from '../../composables/fileImport/useFileImport'
import { useWalletsStore } from '../../stores/wallets.store'
import { currencyName, isoDateLabel, money, movementTotalLines } from '../../utils/fileImport/formatImport'
import PageShell from '../layout/PageShell.vue'
import SectionHeader from '../layout/SectionHeader.vue'
import BaseButton from '../ui/BaseButton.vue'
import BottomSheet from '../ui/BottomSheet.vue'
import LoadingIndicator from '../ui/LoadingIndicator.vue'
import ImportDropzone from './ImportDropzone.vue'
import ImportPreview from './ImportPreview.vue'
import ImportResult from './ImportResult.vue'
import { needsGroupToggles } from '../../utils/fileImport/importGroups'
import { useImportLeaveGuard } from '../../composables/fileImport/useImportLeaveGuard'
import ImportGroupToggles from './ImportGroupToggles.vue'
import ImportWalletPicker from './ImportWalletPicker.vue'

// Pantalla "/movimientos/importar": importar movimientos y transferencias desde un .xlsx o .csv.
// Pasos en la misma pantalla: elegir archivo -> revisar (billeteras + vista previa) -> resultado.
const router = useRouter()
const walletsStore = useWalletsStore()
const importer = useFileImport()
const fade = useFadeTransition()
const movementTotals = computed(() => movementTotalLines(importer.summary.value))

onMounted(() => {
  walletsStore.fetchWallets().catch(() => {})
})
onBeforeUnmount(importer.cancel)
const leaveGuard = useImportLeaveGuard(() => importer.phase.value === 'importing')
// El resultado (y la vuelta a elegir archivo) empiezan arriba, no donde quedo el boton de importar.
watch(importer.phase, (phase) => {
  if (phase === 'done' || phase === 'idle') window.scrollTo({ top: 0 })
})

function goBack() {
  if (importer.phase.value === 'ready') importer.reset()
  else router.push({ name: 'movimientos' })
}

function finish() {
  router.push({ name: 'movimientos' })
}
</script>

<template>
  <PageShell hide-tab-bar>
    <SectionHeader title="Importar archivo" max-width="40rem" @back="goBack" />

    <div class="file-import">
      <Transition :css="false" mode="out-in" @before-enter="fade.onBeforeEnter" @enter="fade.onEnter" @leave="fade.onLeave">
        <div v-if="importer.phase.value === 'idle'" key="idle" class="file-import-step">
          <p class="file-import-intro">
            Sube el historial de Binance P2P o una planilla de gastos e ingresos. Antes de registrar nada verás qué se
            importa y qué se salta.
          </p>
          <ImportDropzone @file="importer.loadFile" />
        </div>

        <div v-else-if="importer.phase.value === 'reading'" key="reading" class="file-import-step file-import-step--center">
          <LoadingIndicator label="Leyendo el archivo…" />
          <p class="file-import-muted">{{ importer.fileName.value }}</p>
        </div>

        <div
          v-else-if="importer.phase.value === 'ready' || importer.phase.value === 'importing'"
          key="ready"
          class="file-import-step"
        >
          <section class="file-import-summary">
            <p class="file-import-kind">{{ importer.parsed.value?.title }}</p>
            <p class="file-import-file">{{ importer.fileName.value }}</p>
            <p v-if="importer.summary.value.firstDate" class="file-import-muted">
              Del {{ isoDateLabel(importer.summary.value.firstDate) }} al {{ isoDateLabel(importer.summary.value.lastDate) }}
            </p>
            <ul class="file-import-stats">
              <li>
                <strong>{{ importer.summary.value.toImport }}</strong><span>se importan</span>
              </li>
              <li>
                <strong>{{ importer.summary.value.skipped }}</strong><span>se saltan</span>
              </li>
              <li>
                <strong>{{ importer.summary.value.duplicates }}</strong><span>ya registradas o repetidas</span>
              </li>
            </ul>
            <ul v-if="importer.summary.value.flows.length > 0" class="file-import-flows">
              <li v-for="flow in importer.summary.value.flows" :key="`${flow.from}-${flow.to}`">
                <span class="file-import-flow-title">
                  {{ flow.count }} × {{ currencyName(flow.from) }} → {{ currencyName(flow.to) }}
                </span>
                <span>
                  Sale {{ money(flow.sent + flow.fees, flow.from) }}<template v-if="flow.fees > 0"> (incluye {{ money(flow.fees, flow.from) }} de comisión)</template>,
                  llega {{ money(flow.received, flow.to) }}
                </span>
                <span v-if="flow.averagePrice" class="file-import-muted">
                  Precio promedio: {{ flow.averagePrice.toLocaleString('es', { maximumFractionDigits: 3 }) }}
                  {{ currencyName(flow.from === 'USDT' ? flow.to : flow.from) }} por USDT
                </span>
              </li>
            </ul>
            <ul v-if="movementTotals.length > 0" class="file-import-flows">
              <li v-for="total in movementTotals" :key="total.title">
                <span class="file-import-flow-title">{{ total.title }}</span>
                <span>{{ total.amounts }}</span>
              </li>
            </ul>
            <p v-if="importer.summary.value.missingAmounts > 0" class="file-import-warning">
              {{ importer.summary.value.missingAmounts }}
              {{ importer.summary.value.missingAmounts === 1 ? 'orden P2P necesita' : 'órdenes P2P necesitan' }} el monto
              en bolívares o dólares, que el estado de cuenta no trae: escríbelo en cada fila (filtro "Monto P2P") o importa
              antes el historial de órdenes P2P de esas fechas, que sí lo trae.
            </p>
            <p v-if="importer.summary.value.notices > 0" class="file-import-warning">
              {{ importer.summary.value.notices }} {{ importer.summary.value.notices === 1 ? 'fila pide' : 'filas piden' }}
              revisión (filtro "Avisos"): se importan igual.
            </p>
            <p v-if="importer.summary.value.warnings > 0" class="file-import-warning">
              {{ importer.summary.value.warnings }} {{ importer.summary.value.warnings === 1 ? 'fila no tendría' : 'filas no tendrían' }}
              saldo suficiente según lo registrado en Berry. Se intentarán igual y, si fallan, se indicará al final.
            </p>
          </section>

          <ImportGroupToggles
            v-if="needsGroupToggles(importer.groups.value)"
            :groups="importer.groups.value"
            :disabled="importer.phase.value === 'importing'"
            @toggle="importer.toggleGroup"
          />

          <ImportWalletPicker
            v-if="importer.currencies.value.length > 0"
            :currencies="importer.currencies.value"
            :wallets="importer.wallets.value"
            :choice="importer.choice.value"
            :p2p-sides="importer.p2pSides.value"
            :p2p-wallets="importer.p2pWallets.value"
            :disabled="importer.phase.value === 'importing'"
            @choose="importer.chooseWallet"
            @choose-p2p="importer.chooseP2pWallet"
          />

          <ImportPreview
            :planned="importer.planned.value"
            :disabled="importer.phase.value === 'importing'"
            @amount="importer.setManualAmount"
          />

          <div class="file-import-actions">
            <p v-if="importer.phase.value === 'importing'" class="file-import-muted" aria-live="polite">
              Importando {{ importer.progress.value.done }} de {{ importer.progress.value.total }}…
              <template v-if="importer.throttled.value">
                Pausa de unos segundos: Berry admite un número de envíos por minuto. Sigue sola.
              </template>
            </p>
            <p v-else-if="importer.missingWallets.value.length > 0" class="file-import-muted">
              Elige las billeteras que faltan para importar todas las filas.
            </p>
            <button
              v-press="0.96"
              type="button"
              class="file-import-secondary"
              :disabled="importer.phase.value === 'importing'"
              @click="importer.reset"
            >
              Otro archivo
            </button>
            <button
              v-press="0.96"
              type="button"
              class="file-import-primary"
              :disabled="!importer.canImport.value"
              @click="importer.runImport"
            >
              {{
                importer.phase.value === 'importing'
                  ? 'Importando…'
                  : `Importar ${importer.summary.value.toImport} ${importer.summary.value.toImport === 1 ? 'fila' : 'filas'}`
              }}
            </button>
          </div>
        </div>

        <div v-else-if="importer.outcome.value" key="done" class="file-import-step">
          <ImportResult :outcome="importer.outcome.value" @again="importer.reset" @finish="finish" />
        </div>
      </Transition>
    </div>

    <!-- Teleport: la transicion entre pantallas aplica transform a la pagina, y un ancestro con
         transform vuelve relativo a el el position:fixed de la hoja (quedaba recortada y a medio
         alto). Mismo patron que DebtCard.vue. -->
    <Teleport to="body">
    <BottomSheet v-if="leaveGuard.pendingLeave.value" title="La importación sigue en curso" @close="leaveGuard.stay">
      <p class="file-import-leave-text">Si sales ahora, las filas que faltan no se envían.</p>
      <div class="file-import-leave-actions">
        <BaseButton variant="secondary" @click="leaveGuard.leave">Salir igual</BaseButton>
        <BaseButton @click="leaveGuard.stay">Seguir importando</BaseButton>
      </div>
    </BottomSheet>
    </Teleport>
  </PageShell>
</template>

<style scoped src="./fileImportView.css"></style>
