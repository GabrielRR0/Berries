<script setup lang="ts">
import { computed, ref } from 'vue'
import { useCollapseTransition } from '../../../../animation/useCollapseTransition'
import type { TrayItem } from '../../../../services/imports/interfaces/imports.interface'
import type { Wallet } from '../../../../services/wallets/interfaces/wallets.interface'
import TrayRow from './TrayRow.vue'

// Lo que ya se entendio: plegado, por tramos, con la opcion de quitar una fila.
const props = defineProps<{ items: TrayItem[]; wallets: Wallet[]; busy: boolean }>()
defineEmits<{ remove: [id: string] }>()

const PAGE = 30
const open = ref(false)
const limit = ref(PAGE)
const visible = computed(() => props.items.slice(0, limit.value))
const collapse = useCollapseTransition()
</script>

<template>
  <section class="tray-section">
    <button type="button" class="tray-toggle" :aria-expanded="open" @click="open = !open">
      {{ open ? 'Ocultar' : 'Ver' }} los {{ items.length }} que ya entendí
    </button>
    <Transition :css="false" @enter="collapse.onEnter" @leave="collapse.onLeave">
      <div v-if="open">
        <ul class="tray-rows">
          <TrayRow v-for="item in visible" :key="item.id" :item="item" :wallets="wallets">
            <button type="button" class="tray-row-remove" :disabled="busy" @click="$emit('remove', item.id)">No guardar este</button>
          </TrayRow>
        </ul>
        <button v-if="items.length > limit" type="button" class="step-link" @click="limit += PAGE">Ver más</button>
      </div>
    </Transition>
  </section>
</template>

<style scoped src="../../shared/stepLayout.css"></style>
<style scoped src="./trayStep.css"></style>
