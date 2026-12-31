<script setup lang="ts">
import BaseButton from '../../ui/BaseButton.vue'
import BottomSheet from '../../ui/BottomSheet.vue'

// La pregunta antes de salir: a mitad de un envio, o con un archivo ya cargado.
defineProps<{ importing: boolean }>()
defineEmits<{ stay: []; leave: []; save: [] }>()
</script>

<template>
  <BottomSheet :title="importing ? 'La importación sigue en curso' : '¿Seguro que quieres salir?'" @close="$emit('stay')">
    <p class="leave-text">
      <template v-if="importing">Si sales ahora, lo que falta no se guarda.</template>
      <template v-else>Todavía no has guardado estos movimientos. Con un borrador sigues donde quedaste.</template>
    </p>
    <div class="leave-actions">
      <template v-if="importing">
        <BaseButton @click="$emit('stay')">Seguir importando</BaseButton>
        <BaseButton variant="secondary" @click="$emit('leave')">Salir igual</BaseButton>
      </template>
      <template v-else>
        <BaseButton @click="$emit('save')">Guardar borrador y salir</BaseButton>
        <BaseButton variant="secondary" @click="$emit('leave')">Salir sin guardar</BaseButton>
        <button type="button" class="leave-stay" @click="$emit('stay')">Seguir aquí</button>
      </template>
    </div>
  </BottomSheet>
</template>

<style scoped src="./leaveSheet.css"></style>
