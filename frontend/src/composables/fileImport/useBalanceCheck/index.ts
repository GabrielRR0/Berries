// "Cuadra tu saldo": guarda lo que cada cuenta tiene de verdad y refresca los saldos.

// ---------- Importaciones ----------
import { ref } from 'vue'
import { setRealBalance } from '../../../services/wallets/wallets.service'
import { useTransactionsStore } from '../../../stores/transactions.store'
import { useWalletsStore } from '../../../stores/wallets.store'
import { useToast } from '../../toast/useToast'

// ---------- Interfaces y tipos ----------
// Con que saldo termino el ultimo estado de cuenta subido.
export interface StatementEnd {
  walletId: string
  balance: number
  until: string
}

// ---------- Funciones ----------
export function useBalanceCheck() {
  const walletsStore = useWalletsStore()
  const transactionsStore = useTransactionsStore()
  const { showToast } = useToast()
  const saving = ref('')
  const done = ref<ReadonlySet<string>>(new Set())

  async function save(walletId: string, balance: number) {
    if (saving.value) return
    saving.value = walletId
    try {
      await setRealBalance(walletId, balance)
      done.value = new Set([...done.value, walletId])
      await Promise.allSettled([
        walletsStore.fetchWallets({ force: true }),
        transactionsStore.fetchTransactions({ force: true }),
      ])
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo cuadrar el saldo.', 'error')
    } finally {
      saving.value = ''
    }
  }

  return { saving, done, save }
}
