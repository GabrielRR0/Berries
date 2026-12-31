<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useBalanceCheck, type StatementEnd } from '../../../composables/fileImport/useBalanceCheck'
import { useWalletsStore } from '../../../stores/wallets.store'
import BottomSheet from '../../ui/BottomSheet.vue'
import BalanceRow from './BalanceRow.vue'

// "Cuadra tu saldo". `walletIds` vacio: todas las cuentas.
const props = defineProps<{ walletIds: string[]; statements: StatementEnd[] }>()
defineEmits<{ close: [] }>()

const walletsStore = useWalletsStore()
const check = useBalanceCheck()
const wallets = computed(() =>
  walletsStore.wallets.filter((wallet) => props.walletIds.length === 0 || props.walletIds.includes(wallet.id)),
)
const statementOf = (walletId: string) => props.statements.find((item) => item.walletId === walletId)

onMounted(() => walletsStore.fetchWallets({ force: true }).catch(() => {}))
</script>

<template>
  <BottomSheet title="Cuadra tu saldo" @close="$emit('close')">
    <p class="balance-intro">
      Escribe lo que tienes hoy. La diferencia queda como «Ajuste de saldo»: no cuenta como gasto ni
      ingreso, y si después registras lo que faltaba, vuelve aquí y se achica.
    </p>
    <BalanceRow
      v-for="wallet in wallets"
      :key="wallet.id"
      :wallet="wallet"
      :statement="statementOf(wallet.id)"
      :saving="check.saving.value === wallet.id"
      :done="check.done.value.has(wallet.id)"
      @save="(balance) => check.save(wallet.id, balance)"
    />
  </BottomSheet>
</template>

<style scoped src="./balance.css"></style>
