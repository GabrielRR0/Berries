// ENTRADA del borrador en la pantalla: ofrecerlo al entrar, guardarlo al salir y borrarlo cuando
// lo suyo ya quedo registrado.

// ---------- Importaciones ----------
import { onMounted, shallowRef, watch } from 'vue'
import { clearImportDraft, loadImportDraft, saveImportDraft } from '../../../utils/importDraft'
import type { ImportDraft } from '../../../utils/importDraft'
import { useToast } from '../../toast/useToast'
import type { useFileImport } from '../useFileImport'
import type { useImportFlow } from '../useImportFlow'

// ---------- Funciones ----------
export function useImportDraft(importer: ReturnType<typeof useFileImport>, flow: ReturnType<typeof useImportFlow>) {
  const { showToast } = useToast()
  const draft = shallowRef<ImportDraft | null>(null)
  // true si el archivo en pantalla es el del borrador guardado.
  let onScreen = false

  onMounted(async () => {
    draft.value = await loadImportDraft()
  })

  watch(importer.phase, (phase) => {
    if (phase === 'reading') onScreen = false
    if (phase === 'done' && onScreen && !importer.outcome.value?.failed.length) discard()
  })

  function discard() {
    clearImportDraft()
    draft.value = null
    onScreen = false
  }

  async function save(): Promise<boolean> {
    const parsed = importer.parsed.value
    if (!parsed || !flow.bank.value) return false
    const saved = await saveImportDraft({
      bankId: flow.bank.value.id,
      fileName: importer.fileName.value,
      parsed,
      manualAmounts: [...importer.manualAmounts.value],
    })
    if (!saved) showToast('No se pudo guardar el borrador en este navegador.', 'error')
    return saved
  }

  async function resume() {
    const saved = draft.value
    if (!saved) return
    flow.resumeAt(saved.bankId)
    await importer.restore(saved)
    onScreen = true
  }

  return { draft, save, resume, discard }
}
