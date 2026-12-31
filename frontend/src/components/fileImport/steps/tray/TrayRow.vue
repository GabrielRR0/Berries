<script setup lang="ts">
import type { TrayItem } from '../../../../services/imports/interfaces/imports.interface'
import type { Wallet } from '../../../../services/wallets/interfaces/wallets.interface'
import { itemAmount, itemDate, walletName } from './useQuestionText'

// Una fila: que es, cuando, en que billetera y cuanto.
defineProps<{ item: TrayItem; wallets: Wallet[] }>()
</script>

<template>
  <li class="tray-row">
    <span class="tray-row-label">{{ item.label }}</span>
    <strong class="tray-row-amount">{{ itemAmount(item, wallets) }}</strong>
    <span class="tray-row-meta">
      {{ itemDate(item) }} ·
      {{ walletName(wallets, item.walletId) }}<template v-if="item.kind === 'transfer'"> → {{ walletName(wallets, item.counterWalletId) }}</template>
    </span>
    <slot />
  </li>
</template>

<style scoped src="./trayRow.css"></style>
