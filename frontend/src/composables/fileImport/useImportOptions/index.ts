// Las opciones de importacion y las respuestas recordadas.

// ---------- Importaciones ----------
import { ref, shallowRef } from 'vue'
import {
  deleteImportRule,
  getImportOptions,
  listImportRules,
  saveImportOptions,
} from '../../../services/imports/imports.service'
import type { ImportOptions, ImportRule, SkippableGroup, Tray } from '../../../services/imports/interfaces/imports.interface'
import { useToast } from '../../toast/useToast'

// ---------- Constantes ----------
export const RECOMMENDED: ImportOptions = { sinceDate: null, matchDays: 1, skipGroups: [] }

// ---------- Funciones ----------
// Que cambio al guardar, contado en movimientos listos.
export function changeMessage(before: number, after: number): string {
  if (after === before) return 'Opciones guardadas.'
  const difference = Math.abs(after - before)
  return `Opciones guardadas: ahora hay ${difference} ${after > before ? 'más' : 'menos'} para guardar.`
}

export function useImportOptions() {
  const { showToast } = useToast()
  const options = ref<ImportOptions>({ ...RECOMMENDED, skipGroups: [] })
  const rules = shallowRef<ImportRule[]>([])
  const busy = ref(false)

  async function run<T>(action: () => Promise<T>): Promise<T | null> {
    busy.value = true
    try {
      return await action()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo completar.', 'error')
      return null
    } finally {
      busy.value = false
    }
  }

  const load = () =>
    run(async () => {
      const [current, saved] = await Promise.all([getImportOptions(), listImportRules()])
      options.value = current
      rules.value = saved
    })

  const save = (): Promise<Tray | null> => run(() => saveImportOptions(options.value))

  const forget = (ruleId: string) =>
    run(async () => {
      await deleteImportRule(ruleId)
      rules.value = rules.value.filter((rule) => rule.id !== ruleId)
    })

  function toggleGroup(group: SkippableGroup, skip: boolean) {
    const others = options.value.skipGroups.filter((item) => item !== group)
    options.value = { ...options.value, skipGroups: skip ? [...others, group] : others }
  }

  const reset = () => (options.value = { ...RECOMMENDED, skipGroups: [] })

  return { options, rules, busy, load, save, forget, toggleGroup, reset }
}
