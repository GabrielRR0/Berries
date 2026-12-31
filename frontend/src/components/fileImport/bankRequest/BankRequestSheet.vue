<script setup lang="ts">
import { computed, ref } from 'vue'
import type { BankFileFormat, BankRequest, BankRequestInput } from '../../../services/imports/interfaces/imports.interface'
import { downloadImportTemplate } from '../../../utils/fileImport'
import BottomSheet from '../../ui/BottomSheet.vue'

// Formulario corto para pedir un banco. Nunca pide el archivo: trae datos personales.
const props = defineProps<{ requests: BankRequest[]; busy: boolean; unknownFile: boolean; send: (input: BankRequestInput) => Promise<boolean> }>()
const emit = defineEmits<{ close: [] }>()

const FORMATS: { value: BankFileFormat; label: string }[] = [
  { value: 'pdf', label: 'PDF' },
  { value: 'excel', label: 'Excel' },
  { value: 'csv', label: 'CSV' },
  { value: 'unknown', label: 'No sé' },
]
const STATUS = { received: 'Recibido', in_progress: 'Lo estamos haciendo', available: '¡Ya disponible!' }
const SUGGESTIONS = ['Banesco', 'Mercantil', 'BBVA Provincial', 'BNC', 'Bancamiga', 'Facebank', 'Zelle', 'PayPal', 'Wise', 'Bancolombia', 'Nequi']

const bank = ref('')
const country = ref('Venezuela')
const fileFormat = ref<BankFileFormat>('unknown')
const note = ref('')
const ready = computed(() => bank.value.trim().length >= 2 && country.value.trim().length >= 2)

async function submit() {
  if (!ready.value || props.busy) return
  const input = { bank: bank.value, country: country.value, fileFormat: fileFormat.value, note: note.value }
  if (await props.send(input)) bank.value = note.value = ''
}
</script>

<template>
  <BottomSheet title="Pide tu banco" @close="emit('close')">
    <p class="request-text">
      <strong v-if="unknownFile">Todavía no entiendo los archivos de este banco.</strong>
      Pídelo y te avisamos aquí cuando esté listo.
    </p>

    <form class="request-form" @submit.prevent="submit">
      <label>
        ¿Cuál es tu banco?
        <input v-model="bank" maxlength="60" list="bank-suggestions" autocomplete="off" />
        <datalist id="bank-suggestions">
          <option v-for="name in SUGGESTIONS" :key="name" :value="name" />
        </datalist>
      </label>
      <label>
        País
        <input v-model="country" maxlength="40" />
      </label>
      <label>
        ¿En qué formato te da los movimientos?
        <select v-model="fileFormat">
          <option v-for="item in FORMATS" :key="item.value" :value="item.value">{{ item.label }}</option>
        </select>
      </label>
      <label>
        Algo más (opcional)
        <textarea v-model="note" maxlength="300" rows="2" />
      </label>
      <p class="request-hint">No envíes números de cuenta ni claves. No necesitamos tu archivo.</p>
      <button type="submit" class="request-send" :disabled="busy || !ready">Pedir mi banco</button>
    </form>

    <ul v-if="requests.length > 0" class="request-list">
      <li v-for="request in requests" :key="request.id">
        <span>{{ request.bankName }}</span>
        <strong>{{ STATUS[request.status] }}</strong>
      </li>
    </ul>

    <p class="request-hint">Mientras tanto, puedes pasar tus movimientos a nuestra plantilla de Excel.</p>
    <button type="button" class="request-link" @click="downloadImportTemplate">Descargar plantilla</button>
  </BottomSheet>
</template>

<style scoped src="./bankRequest.css"></style>
