// ---------- Interfaces y tipos ----------
// Posicion horizontal donde empieza cada columna del PDF.
export interface BdvColumns {
  description: number
  date: number
  mov: number
}

// Una fila del estado de cuenta tal como esta escrita.
export interface BdvMovement {
  date: string
  // "ND" sale, "NC" entra, "SI" saldo inicial.
  mov: string
  debit: number | null
  credit: number | null
  balance: number | null
  reference: string | null
  description: string
}

// Una fila con todas sus cifras.
export type CompleteMovement = BdvMovement & { debit: number; credit: number; balance: number }

export interface BdvReading {
  opening: number | null
  closing: number | null
  credits: number
  // Filas sin cifras o cuyo saldo no cuadra con el anterior.
  broken: number
}
