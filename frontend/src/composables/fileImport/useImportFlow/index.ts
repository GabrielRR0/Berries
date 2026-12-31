// ENTRADA del recorrido: banco -> billeteras -> archivo -> bandeja. Siempre empieza en el banco;
// el ultimo usado solo aparece marcado.

// ---------- Importaciones ----------
import { computed, ref } from 'vue'
import { BANKS } from './banks'
import type { BankId, BankOption } from './banks'

// ---------- Interfaces y tipos ----------
export type ImportStage = 'bank' | 'wallet' | 'upload' | 'tray'

// ---------- Constantes ----------
const STORAGE_KEY = 'berry.import.bank'

// ---------- Funciones ----------
function savedBank(): BankOption | null {
  try {
    return BANKS.find((bank) => bank.id === localStorage.getItem(STORAGE_KEY)) ?? null
  } catch {
    return null
  }
}

function saveBank(id: BankId) {
  try {
    localStorage.setItem(STORAGE_KEY, id)
  } catch {
    // Sin almacenamiento solo se pierde el atajo.
  }
}

export function useImportFlow() {
  const bank = ref<BankOption | null>(savedBank())
  const stage = ref<ImportStage>('bank')
  const asksWallets = computed(() => (bank.value?.questions.length ?? 0) > 0)

  function chooseBank(option: BankOption) {
    bank.value = option
    saveBank(option.id)
    stage.value = option.questions.length > 0 ? 'wallet' : 'upload'
  }

  function toUpload() {
    stage.value = 'upload'
  }

  function toTray() {
    stage.value = 'tray'
  }

  // false = ya estaba en el primer paso.
  function back(): boolean {
    if (stage.value === 'bank') return false
    stage.value = stage.value === 'upload' && asksWallets.value ? 'wallet' : 'bank'
    return true
  }

  return { bank, stage, chooseBank, toUpload, toTray, back }
}

// ---------- Lo que se usa desde fuera ----------
export { BANKS } from './banks'
export type { BankId, BankOption, WalletQuestion } from './banks'
