// ---------- Interfaces y tipos ----------
// Posicion horizontal donde empieza cada columna del PDF.
export interface ZinliColumns {
  reason: number
  description: number
  reference: number
  amount: number
}

// Una fila del resumen tal como esta escrita.
export interface ZinliMovement {
  date: string
  // "Pagaste", "Recargaste", "Enviaste"...
  reason: string
  description: string
  reference: string | null
  // Positivo entra, negativo sale; null si no se pudo leer.
  signed: number | null
}

export type ReadMovement = ZinliMovement & { signed: number }
