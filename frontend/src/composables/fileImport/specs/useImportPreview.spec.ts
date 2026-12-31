import { describe, expect, it } from 'vitest'
import { nextTick, ref } from 'vue'
import type { PlannedRow } from '../../../utils/fileImport/plan/shared/types'
import { useImportPreview } from '../useImportPreview'

function planned(id: string, imported: boolean): PlannedRow {
  return {
    row: { id } as PlannedRow['row'],
    skipReason: imported ? null : 'motivo',
    warning: null,
    notice: null,
    duplicate: false,
    amountInput: null,
    flow: null,
    operation: imported ? ({ type: 'movement', params: {} } as PlannedRow['operation']) : null,
  }
}

describe('vista previa: animacion al cambiar de filtro', () => {
  it('al cambiar de filtro las filas viejas salen sin animar (no se superponen con las nuevas)', async () => {
    const preview = useImportPreview(ref([planned('a', true), planned('b', false)]))
    expect(preview.animateLeave()).toBe(true)
    preview.setFilter('import')
    expect(preview.animateLeave()).toBe(false)
    await nextTick()
    // Pasado el cambio, una fila que deja el filtro vuelve a salir animada.
    expect(preview.animateLeave()).toBe(true)
  })

  it('elegir el mismo filtro no cambia nada', () => {
    const preview = useImportPreview(ref([planned('a', true)]))
    preview.setFilter('all')
    expect(preview.animateLeave()).toBe(true)
  })

  it('si el filtro se queda sin filas vuelve a Todas, tambien sin animar la salida', async () => {
    const rows = ref([planned('a', true), planned('b', false)])
    const preview = useImportPreview(rows)
    preview.setFilter('skip')
    await nextTick()
    rows.value = [planned('a', true), planned('b', true)]
    await nextTick()
    expect(preview.filter.value).toBe('all')
  })
})
