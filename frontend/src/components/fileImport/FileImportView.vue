<script setup lang="ts">
import { computed, onMounted, ref, shallowRef, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useFadeTransition } from '../../animation/useFadeTransition'
import type { StatementEnd } from '../../composables/fileImport/useBalanceCheck'
import { useExampleTray } from '../../composables/fileImport/useExampleTray'
import { useBankRequests } from '../../composables/fileImport/useBankRequests'
import { useFileImport } from '../../composables/fileImport/useFileImport'
import { useImportFlow } from '../../composables/fileImport/useImportFlow'
import { changeMessage } from '../../composables/fileImport/useImportOptions'
import { useImportTray } from '../../composables/fileImport/useImportTray'
import type { Tray } from '../../services/imports/interfaces/imports.interface'
import { useOfflineQueueStore } from '../../stores/offlineQueue.store'
import { useToast } from '../../composables/toast/useToast'
import { useWalletsStore } from '../../stores/wallets.store'
import PageShell from '../layout/PageShell.vue'
import SectionHeader from '../layout/SectionHeader.vue'
import BottomSheet from '../ui/BottomSheet.vue'
import BalanceSheet from './balance/BalanceSheet.vue'
import BankRequestSheet from './bankRequest/BankRequestSheet.vue'
import SettingsSheet from './settings/SettingsSheet.vue'
import BankStep from './steps/bank/BankStep.vue'
import TrayStep from './steps/tray/TrayStep.vue'
import UploadStep from './steps/upload/UploadStep.vue'
import WalletStep from './steps/wallet/WalletStep.vue'

// ENTRADA de "/movimientos/importar", un paso a la vez:
// banco -> billeteras -> archivo -> bandeja (revisar y guardar).
const router = useRouter()
const walletsStore = useWalletsStore()
const importer = useFileImport()
const flow = useImportFlow()
const tray = useImportTray()
const { showToast } = useToast()
const fade = useFadeTransition()
const showHelp = ref(false)
const showSettings = ref(false)
const showBankRequest = ref(false)
const banks = useBankRequests()
// De lo ultimo subido: lo que no cuadra con el banco.
const problems = ref<string[]>([])

// "Cuadra tu saldo": null = cerrado; lista vacia = todas las cuentas.
const balanceFor = ref<string[] | null>(null)
const statements = ref<StatementEnd[]>([])

// El ejemplo se crea de nuevo cada vez: siempre empieza igual.
const example = shallowRef<ReturnType<typeof useExampleTray> | null>(null)
const step = computed(() => (example.value ? 'example' : flow.stage.value))
const STEP_NUMBER = { bank: 1, wallet: 2, upload: 3, tray: 4, example: 4 } as const

onMounted(() => {
  walletsStore.fetchWallets().catch(() => {})
  // Primero lo que quedo sin enviar por falta de conexion, despues la bandeja.
  useOfflineQueueStore().syncAll().catch(() => {}).finally(tray.load)
  banks.load()
})
watch(step, () => window.scrollTo({ top: 0 }))

// Uno detras de otro: el cruce se recalcula con cada uno y el orden no cambia el resultado.
// Devuelve cuantos movimientos nuevos entraron, o null si ese archivo no llego.
async function uploadOne(file: File): Promise<number | null> {
  const sent = await importer.loadFile(file)
  if (importer.unknownBank.value) showBankRequest.value = true
  if (!sent) return null
  problems.value = [...problems.value, ...sent.problems]
  if (sent.statement) {
    const { walletId } = sent.statement
    statements.value = [...statements.value.filter((item) => item.walletId !== walletId), sent.statement]
  }
  tray.receive(sent.tray)
  if (!flow.bank.value?.profiles.includes(sent.profile)) {
    showToast(`${importer.fileName.value} no parece de ${flow.bank.value?.name}. Revisa que sea el correcto.`, 'info')
  }
  return sent.added
}

async function upload(files: File[]) {
  problems.value = []
  const added: number[] = []
  for (const file of files) {
    const count = await uploadOne(file)
    if (count !== null) added.push(count)
  }
  if (added.length === 0) return
  flow.toTray()
  if (added.every((count) => count === 0)) showToast('Ahí no hay nada nuevo.', 'info')
}

// Cambiar una opcion recalcula lo pendiente: se dice que cambio.
function applySettings(next: Tray) {
  const before = tray.ready.value.length
  tray.receive(next)
  showToast(changeMessage(before, tray.ready.value.length), 'success')
}

function goBack() {
  if (example.value) example.value = null
  else if (!flow.back()) router.push({ name: 'movimientos' })
}
</script>

<template>
  <PageShell hide-tab-bar>
    <SectionHeader title="Importar" max-width="32rem" @back="goBack" @help="showHelp = true" />

    <div class="file-import">
      <div class="file-import-progress" role="img" :aria-label="`Paso ${STEP_NUMBER[step]} de 4`">
        <span v-for="number in 4" :key="number" :class="{ 'file-import-progress--done': number <= STEP_NUMBER[step] }" />
      </div>

      <Transition :css="false" mode="out-in" @before-enter="fade.onBeforeEnter" @enter="fade.onEnter" @leave="fade.onLeave">
        <BankStep
          v-if="step === 'bank'"
          key="bank"
          :selected="flow.bank.value"
          :pending="tray.pending.value"
          :has-imports="tray.tray.value.batches.length > 0"
          :new-banks="banks.available.value.map((request) => request.bankName)"
          @request-bank="showBankRequest = true"
          @settings="showSettings = true"
          @choose="flow.chooseBank"
          @review="flow.toTray"
          @example="example = useExampleTray()"
          @balance="balanceFor = []"
        />
        <TrayStep
          v-else-if="step === 'example' && example"
          key="example"
          example
          :tray="example"
          :wallets="example.wallets"
          :problems="[]"
          @finish="example = null"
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
          :reading="importer.reading.value"
          :file-name="importer.fileName.value"
          @files="upload"
          @change-bank="flow.stage.value = 'bank'"
        />
        <TrayStep
          v-else-if="step === 'tray'"
          key="tray"
          :tray="tray"
          :wallets="importer.wallets.value"
          :problems="problems"
          @another="flow.stage.value = 'bank'"
          @finish="router.push({ name: 'movimientos' })"
          @settings="showSettings = true"
          @balance="balanceFor = tray.savedWallets.value"
        />
      </Transition>
    </div>

    <!-- Teleport: la transicion entre pantallas aplica transform a la pagina, y un ancestro con
         transform vuelve relativo a el el position:fixed de la hoja. -->
    <Teleport to="body">
      <SettingsSheet
        v-if="showSettings"
        :wallets="importer.wallets.value"
        @close="showSettings = false"
        @saved="applySettings"
      />
      <BalanceSheet
        v-if="balanceFor"
        :wallet-ids="balanceFor"
        :statements="statements"
        @close="balanceFor = null"
      />
      <BankRequestSheet
        v-if="showBankRequest"
        :requests="banks.requests.value"
        :busy="banks.busy.value"
        :unknown-file="importer.unknownBank.value"
        :send="banks.send"
        @close="showBankRequest = false"
      />
      <BottomSheet v-if="showHelp" title="Cómo funciona" @close="showHelp = false">
        <p class="file-import-help">Traes los movimientos de tu banco desde un archivo, sin escribirlos uno por uno.</p>
        <p class="file-import-help">Lo que subes queda pendiente hasta que toques «Guardar»: puedes salir y seguir otro día. Si vendes o compras USDT, sube Binance y tu banco: junto las dos partes para no contarlas dos veces.</p>
        <p class="file-import-help">El archivo se lee en tu dispositivo: no se sube. Al servidor solo van los movimientos, cifrados.</p>
      </BottomSheet>
    </Teleport>
  </PageShell>
</template>

<style scoped src="./fileImportView.css"></style>
