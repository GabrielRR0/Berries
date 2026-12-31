// Lo que la pantalla lee de una bandeja: preguntas, listos y contadores. Lo usan la bandeja real
// y la del ejemplo.

// ---------- Importaciones ----------
import { computed, ref } from 'vue'
import type { Ref } from 'vue'
import type { Tray } from '../../../services/imports/interfaces/imports.interface'
import { buildQuestions, countByStatus, readyItems } from './questions'

// ---------- Funciones ----------
export function useTrayView(tray: Ref<Tray>) {
  // Preguntas dejadas para despues (solo en esta visita).
  const later = ref<ReadonlySet<string>>(new Set())

  const questions = computed(() => buildQuestions(tray.value))
  const question = computed(() => questions.value.find((item) => !later.value.has(item.key)) ?? null)
  const ready = computed(() => readyItems(tray.value))
  const matched = computed(() => countByStatus(tray.value, 'matched'))
  const registered = computed(() => countByStatus(tray.value, 'registered'))
  const pending = computed(() => ready.value.length + questions.value.reduce((sum, item) => sum + item.items.length, 0))

  const postpone = (key: string) => (later.value = new Set([...later.value, key]))
  const reviewPostponed = () => (later.value = new Set())

  return { questions, question, ready, matched, registered, pending, postpone, reviewPostponed }
}
