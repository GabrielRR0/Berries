// ---------- Interfaces y tipos ----------
export type ImportPhase = 'idle' | 'reading' | 'ready' | 'importing' | 'done'

export interface ImportOutcomeItem {
  line: number
  label: string
  // Numero de orden o referencia de la fila (para saber cual es sin abrir el archivo).
  reference: string | null
  reason: string
}

export interface ImportOutcome {
  fileName: string
  imported: ImportOutcomeItem[]
  skipped: ImportOutcomeItem[]
  failed: ImportOutcomeItem[]
  // true si se salio de la pantalla antes de terminar.
  interrupted: boolean
}
