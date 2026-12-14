<script setup lang="ts">
import { ref } from 'vue'
import { useCollapseTransition } from '../../animation/useCollapseTransition'
import { useInstallPrompt } from '../../composables/pwa/useInstallPrompt'

// Tarjeta "Instalar app" de Inicio. Con el evento nativo de Chrome el boton
// instala de una; si Chrome aun no lo ofrece, el mismo boton despliega los
// pasos manuales. Vive montada siempre (el v-if esta en DashboardMain.vue con
// <Transition>) para no saltar el layout al aparecer.
const { canPromptNatively, isInstalling, install, dismiss } = useInstallPrompt()
const collapse = useCollapseTransition()
const showSteps = ref(false)

function onPrimary() {
  if (canPromptNatively.value) {
    install()
    return
  }
  showSteps.value = !showSteps.value
}
</script>

<template>
  <section class="install-card" aria-label="Instalar la app">
    <div class="install-head">
      <span class="install-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M12 3v12m0 0-4-4m4 4 4-4M5 19h14" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </span>
      <div class="install-copy">
        <p class="install-title">Instala Berries en tu teléfono</p>
        <p class="install-subtitle">Ábrela como una app, sin barra del navegador.</p>
      </div>
      <button type="button" class="install-close" aria-label="Cerrar" @click="dismiss">×</button>
    </div>

    <div class="install-actions">
      <button
        v-press="0.97"
        type="button"
        class="install-button"
        :disabled="isInstalling"
        :aria-expanded="canPromptNatively ? undefined : showSteps"
        @click="onPrimary"
      >
        {{ canPromptNatively ? 'Instalar app' : showSteps ? 'Ocultar pasos' : 'Ver cómo instalar' }}
      </button>
      <button
        v-if="canPromptNatively"
        type="button"
        class="install-link"
        :aria-expanded="showSteps"
        @click="showSteps = !showSteps"
      >
        {{ showSteps ? 'Ocultar pasos' : 'Ver pasos' }}
      </button>
    </div>

    <Transition :css="false" @enter="collapse.onEnter" @leave="collapse.onLeave">
      <ol v-if="showSteps" class="install-steps">
        <li>Abre esta página en <strong>Chrome</strong>.</li>
        <li>Toca el menú <strong>⋮</strong> (arriba a la derecha).</li>
        <li>Elige <strong>Instalar aplicación</strong> o <strong>Añadir a pantalla de inicio</strong>.</li>
        <li>Confirma con <strong>Instalar</strong>. El icono aparece en tu pantalla de inicio.</li>
      </ol>
    </Transition>
  </section>
</template>

<style scoped src="./installAppCard.css"></style>
