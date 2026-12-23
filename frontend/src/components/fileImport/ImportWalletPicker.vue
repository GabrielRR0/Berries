<script setup lang="ts">
import type { Wallet } from '../../services/wallets/interfaces/wallets.interface'
import { NO_CURRENCY } from '../../utils/fileImport/importPlan'
import type { P2pWallets, WalletChoice } from '../../utils/fileImport/importPlan'
import { currencyName } from '../../utils/fileImport/formatImport'

// Una billetera por moneda del archivo (USDT -> Binance, Bs -> el banco...). Vienen elegidas
// cuando no hay duda; si falta alguna, las filas de esa moneda se saltan.
// Las ordenes P2P del estado de cuenta no dicen la moneda local: una configuracion global dice a
// donde llega el dinero de las ventas y de donde sale el de las compras (se recuerda).
withDefaults(
  defineProps<{
    currencies: string[]
    wallets: Wallet[]
    choice: WalletChoice
    p2pSides?: { sell: boolean; buy: boolean }
    p2pWallets?: P2pWallets
    disabled?: boolean
  }>(),
  { p2pSides: () => ({ sell: false, buy: false }), p2pWallets: () => ({ sellTo: '', buyFrom: '' }) },
)
defineEmits<{ choose: [currency: string, walletId: string]; chooseP2p: [side: keyof P2pWallets, walletId: string] }>()

const P2P_ROWS: { side: keyof P2pWallets; flag: 'sell' | 'buy'; label: string; hint: string }[] = [
  { side: 'sellTo', flag: 'sell', label: 'Ventas', hint: 'Al vender USDT, el dinero llega a' },
  { side: 'buyFrom', flag: 'buy', label: 'Compras', hint: 'Al comprar USDT, el dinero sale de' },
]

function optionsFor(wallets: Wallet[], currency: string): Wallet[] {
  return currency === NO_CURRENCY ? wallets : wallets.filter((wallet) => wallet.currency === currency)
}
</script>

<template>
  <section class="wallet-picker">
    <h3 class="wallet-picker-title">Billeteras</h3>
    <p class="wallet-picker-subtitle">Dónde se registra cada moneda del archivo.</p>
    <div v-for="currency in currencies" :key="currency" class="wallet-picker-row">
      <label class="wallet-picker-label" :for="`wallet-${currency}`">
        {{ currency === NO_CURRENCY ? 'Filas sin moneda' : currencyName(currency) }}
      </label>
      <select
        :id="`wallet-${currency}`"
        class="wallet-picker-select"
        :class="{ 'wallet-picker-select--missing': !choice[currency] }"
        :value="choice[currency] ?? ''"
        :disabled="disabled || optionsFor(wallets, currency).length === 0"
        @change="$emit('choose', currency, ($event.target as HTMLSelectElement).value)"
      >
        <option value="">
          {{ optionsFor(wallets, currency).length === 0 ? `No tienes billeteras en ${currency}` : 'Elige una billetera' }}
        </option>
        <option v-for="wallet in optionsFor(wallets, currency)" :key="wallet.id" :value="wallet.id">
          {{ wallet.name }} · {{ wallet.currency }}
        </option>
      </select>
    </div>

    <template v-if="p2pSides.sell || p2pSides.buy">
      <h3 class="wallet-picker-title wallet-picker-title--section">Órdenes P2P</h3>
      <p class="wallet-picker-subtitle">
        El estado de cuenta solo trae los USDT. Elige la otra billetera de cada orden; se recuerda para las próximas
        importaciones.
      </p>
      <template v-for="item in P2P_ROWS" :key="item.side">
        <div v-if="p2pSides[item.flag]" class="wallet-picker-row">
          <label class="wallet-picker-label" :for="`p2p-${item.side}`" :title="item.hint">{{ item.label }}</label>
          <select
            :id="`p2p-${item.side}`"
            class="wallet-picker-select"
            :class="{ 'wallet-picker-select--missing': !p2pWallets[item.side] }"
            :value="p2pWallets[item.side]"
            :disabled="disabled"
            :aria-label="item.hint"
            @change="$emit('chooseP2p', item.side, ($event.target as HTMLSelectElement).value)"
          >
            <option value="">{{ item.hint }}…</option>
            <option v-for="wallet in wallets.filter((w) => w.currency !== 'USDT')" :key="wallet.id" :value="wallet.id">
              {{ wallet.name }} · {{ wallet.currency }}
            </option>
          </select>
        </div>
      </template>
    </template>
  </section>
</template>

<style scoped src="./importWalletPicker.css"></style>
