<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useFadeTransition } from '../../animation/useFadeTransition'
import { useImportDraft } from '../../composables/fileImport/useImportDraft'
import { useFileImport } from '../../composables/fileImport/useFileImport'
import { useImportFlow } from '../../composables/fileImport/useImportFlow'
import { useImportLeaveGuard } from '../../composables/fileImport/useImportLeaveGuard'
import { useAuthStore } from '../../stores/auth.store'
import { useWalletsStore } from '../../stores/wallets.store'
import PageShell from '../layout/PageShell.vue'
import SectionHeader from '../layout/SectionHeader.vue'
import BottomSheet from '../ui/BottomSheet.vue'
import LeaveSheet from './leave/LeaveSheet.vue'
import BankStep from './steps/bank/BankStep.vue'
import ImportResult from './steps/result/ImportResult.vue'
import ReviewStep from './steps/review/ReviewStep.vue'
import UploadStep from './steps/upload/UploadStep.vue'
import WalletStep from './steps/wallet/WalletStep.vue'

// ENTRADA de "/movimientos/importar", un paso a la vez:
// banco -> billeteras -> archivo -> revisar y guardar -> resultado.
const router = useRouter()
const walletsStore = useWalletsStore()
const importer = useFileImport()
const flow = useImportFlow()
const { draft, save, resume, discard } = useImportDraft(importer, flow)
const authStore = useAuthStore()
const fade = useFadeTransition()
const showHelp = ref(false)

const step = computed(() => {
  const phase = importer.phase.value
  if (phase === 'done') return 'result'
  if (phase === 'ready' || phase === 'importing') return 'review'
  return flow.stage.value
})
const STEP_NUMBER = { bank: 1, wallet: 2, upload: 3, review: 4, result: 4 } as const

// El archivo puede ser de otro banco que el elegido: se avisa, se lee igual.
const otherBank = computed(() => {
  const profile = importer.parsed.value?.profile
  return step.value === 'review' && profile !== undefined && !flow.bank.value?.profiles.includes(profile)
})

onMounted(() => {
  walletsStore.fetchWallets().catch(() => {})
})
onBeforeUnmount(importer.cancel)
// Se pregunta antes de salir si hay un archivo cargado (salvo que la sesion haya terminado).
const leaveGuard = useImportLeaveGuard(
  () => authStore.isAuthenticated && ['ready', 'importing'].includes(importer.phase.value),
)
watch(step, () => window.scrollTo({ top: 0 }))

async function saveAndLeave() {
  if (await save()) leaveGuard.leave()
  else leaveGuard.stay()
}

function goBack() {
  // Desde la revision, atras es salir: la guarda pregunta antes.
  if (step.value === 'review' || step.value === 'result' || !flow.back()) router.push({ name: 'movimientos' })
}
</script>

<template>
  <PageShell hide-tab-bar>
    <SectionHeader title="Importar" max-width="32rem" @back="goBack" @help="showHelp = true" />

    <div class="file-import">
      <div class="file-import-progress" role="img" :aria-label="`Paso ${STEP_NUMBER[step]} de 4`">
        <span v-for="number in 4" :key="number" :class="{ 'file-import-progress--done': number <= STEP_NUMBER[step] }" />
      </div>
      <p v-if="otherBank" class="file-import-notice">Este archivo no parece de {{ flow.bank.value?.name }}. Revisa que sea el correcto.</p>

      <Transition :css="false" mode="out-in" @before-enter="fade.onBeforeEnter" @enter="fade.onEnter" @leave="fade.onLeave">
        <BankStep
          v-if="step === 'bank'"
          key="bank"
          :selected="flow.bank.value"
          :draft="draft"
          @choose="flow.chooseBank"
          @resume="resume"
          @discard="discard"
        />
        <WalletStep
          v-else-if="step === 'wallet' && flow.bank.value"
          key="wallet"
          :bank="flow.bank.value"
          :wallets="importer.wallets.value"
          :p2p-wallets="importer.p2pWallets.value"
          :suggested-wallet="importer.suggestedWallet"
          @choose="importer.chooseWallet"
          @choose-p2p="importer.chooseP2pWallet"
          @next="flow.toUpload"
        />
        <UploadStep
          v-else-if="step === 'upload' && flow.bank.value"
          key="upload"
          :bank="flow.bank.value"
          :reading="importer.phase.value === 'reading'"
          :file-name="importer.fileName.value"
          @file="importer.loadFile"
          @change-bank="flow.stage.value = 'bank'"
        />
        <ReviewStep v-else-if="step === 'review'" key="review" :importer="importer" />
        <ImportResult
          v-else-if="importer.outcome.value"
          key="result"
          :outcome="importer.outcome.value"
          @again="importer.reset"
          @finish="router.push({ name: 'movimientos' })"
        />
      </Transition>
    </div>

    <!-- Teleport: la transicion entre pantallas aplica transform a la pagina, y un ancestro con
         transform vuelve relativo a el el position:fixed de la hoja. -->
    <Teleport to="body">
      <BottomSheet v-if="showHelp" title="Cómo funciona" @close="showHelp = false">
        <p class="file-import-help">Traes los movimientos de tu banco desde un archivo, sin escribirlos uno por uno.</p>
        <p class="file-import-help">Antes de guardar ves qué se va a registrar. Lo que ya habías registrado no se repite.</p>
        <p class="file-import-help">El archivo se lee en tu dispositivo: no se sube ni se guarda.</p>
      </BottomSheet>
      <LeaveSheet
        v-if="leaveGuard.pendingLeave.value"
        :importing="importer.phase.value === 'importing'"
        @stay="leaveGuard.stay"
        @leave="leaveGuard.leave"
        @save="saveAndLeave"
      />
    </Teleport>
  </PageShell>
</template>

<style scoped src="./fileImportView.css"></style>
