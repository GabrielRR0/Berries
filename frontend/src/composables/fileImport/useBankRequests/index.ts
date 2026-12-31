// "Pide tu banco": tus pedidos y enviar uno nuevo.

// ---------- Importaciones ----------
import { computed, ref, shallowRef } from 'vue'
import { listBankRequests, requestBank } from '../../../services/imports/imports.service'
import type { BankRequest, BankRequestInput } from '../../../services/imports/interfaces/imports.interface'
import { useToast } from '../../toast/useToast'

// ---------- Funciones ----------
export function sentMessage(request: BankRequest): string {
  if (request.status === 'available') return `¡${request.bankName} ya se puede importar! Sube tu archivo.`
  if (request.others > 0) return 'Ya lo pidieron más personas: sumamos tu voto.'
  return 'Listo, anotamos tu pedido.'
}

export function useBankRequests() {
  const { showToast } = useToast()
  const requests = shallowRef<BankRequest[]>([])
  const busy = ref(false)
  const available = computed(() => requests.value.filter((request) => request.status === 'available'))

  // Solo informa: si falla, la pantalla sigue igual.
  async function load() {
    try {
      requests.value = await listBankRequests()
    } catch {
      // Sin conexion no hay lista, y no hace falta avisar.
    }
  }

  async function send(input: BankRequestInput): Promise<boolean> {
    busy.value = true
    try {
      const sent = await requestBank(input)
      requests.value = [sent, ...requests.value.filter((request) => request.id !== sent.id)]
      showToast(sentMessage(sent), 'success')
      return true
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo enviar tu pedido.', 'error')
      return false
    } finally {
      busy.value = false
    }
  }

  return { requests, available, busy, load, send }
}
