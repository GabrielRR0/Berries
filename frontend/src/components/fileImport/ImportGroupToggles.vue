<script setup lang="ts">
import ToggleSwitch from '../ui/ToggleSwitch.vue'
import type { ImportGroupId, ImportGroupOption } from '../../utils/fileImport/importGroups'

// "Qué importar": un interruptor por tipo de movimiento del archivo. Lo desactivado se salta
// (con su motivo en la lista) y la eleccion se recuerda para la proxima importacion.
defineProps<{ groups: ImportGroupOption[]; disabled?: boolean }>()
defineEmits<{ toggle: [id: ImportGroupId, on: boolean] }>()

function rowsLabel(rows: number): string {
  return `${rows} ${rows === 1 ? 'fila' : 'filas'}`
}
</script>

<template>
  <fieldset class="import-groups" :disabled="disabled">
    <legend class="import-groups-title">Qué importar</legend>
    <p class="import-groups-subtitle">Activa solo los tipos de movimiento que quieres llevar a Berry.</p>
    <ul class="import-groups-list">
      <li
        v-for="group in groups"
        :key="group.id"
        class="import-groups-item"
        :class="{ 'import-groups-item--off': !group.on, 'import-groups-item--incomplete': group.incomplete }"
        :data-testid="`import-group-${group.id}`"
      >
        <ToggleSwitch
          v-if="!group.locked"
          :model-value="group.on"
          :label="`${group.label} · ${rowsLabel(group.rows)}`"
          @update:model-value="$emit('toggle', group.id, $event)"
        />
        <p v-else class="import-groups-locked">
          <span>{{ group.label }} · {{ rowsLabel(group.rows) }}</span>
          <span class="import-groups-badge">No se importan</span>
        </p>
        <p class="import-groups-description">
          <strong v-if="group.incomplete" class="import-groups-flag">Le falta información.</strong>
          {{ group.description }}
        </p>
      </li>
    </ul>
  </fieldset>
</template>

<style scoped src="./importGroupToggles.css"></style>
