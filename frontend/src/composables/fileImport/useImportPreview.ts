import { computed, nextTick, ref, watch } from 'vue'
import type { Ref } from 'vue'
import type { PlannedRow } from '../../utils/fileImport/importPlan'
import { filterPlanned } from '../../utils/fileImport/importSummary'
import type { PreviewFilter } from '../../utils/fileImport/importSummary'

const PAGE_SIZE = 50

// Filtro y paginado de la vista previa: un archivo puede traer cientos de filas.
export function useImportPreview(planned: Ref<PlannedRow[]>) {
  const filter = ref<PreviewFilter>('all')
  const limit = ref(PAGE_SIZE)
  // Al cambiar de filtro se reemplaza la lista entera: si las filas viejas salieran deslizandose
  // (en absolute) mientras entran las nuevas, se superponen y la lista salta. Mientras dura ese
  // cambio, las viejas se quitan sin animar y solo se anima la entrada de las nuevas.
  let swapping = false

  function markSwap() {
    swapping = true
    void nextTick(() => {
      swapping = false
    })
  }

  // false = quitar la fila de inmediato (cambio de filtro); true = animar su salida (ej. una fila
  // que deja el filtro "Monto P2P" al escribir su monto).
  function animateLeave(): boolean {
    return !swapping
  }

  const counts = computed(() => ({
    all: planned.value.length,
    import: filterPlanned(planned.value, 'import').length,
    skip: filterPlanned(planned.value, 'skip').length,
    warning: filterPlanned(planned.value, 'warning').length,
    missing: filterPlanned(planned.value, 'missing').length,
  }))

  const options = computed(() =>
    [
      { value: 'all', label: `Todas (${counts.value.all})` },
      { value: 'import', label: `Se importan (${counts.value.import})` },
      { value: 'skip', label: `Se saltan (${counts.value.skip})` },
      { value: 'missing', label: `Monto P2P (${counts.value.missing})` },
      { value: 'warning', label: `Avisos (${counts.value.warning})` },
    ].filter((option) => option.value === 'all' || counts.value[option.value as PreviewFilter] > 0),
  )

  const filtered = computed(() => filterPlanned(planned.value, filter.value))
  const visible = computed(() => filtered.value.slice(0, limit.value))
  const hiddenCount = computed(() => Math.max(0, filtered.value.length - limit.value))

  // Un filtro que se queda sin filas (ej. se eligio la billetera que faltaba) vuelve a "Todas".
  watch(options, (list) => {
    if (!list.some((option) => option.value === filter.value)) {
      markSwap()
      filter.value = 'all'
    }
  })
  watch(filter, () => {
    limit.value = PAGE_SIZE
  })

  function setFilter(value: string) {
    if (value === filter.value) return
    markSwap()
    filter.value = value as PreviewFilter
  }

  function showMore() {
    limit.value += PAGE_SIZE
  }

  return { filter, options, visible, hiddenCount, setFilter, showMore, animateLeave }
}
