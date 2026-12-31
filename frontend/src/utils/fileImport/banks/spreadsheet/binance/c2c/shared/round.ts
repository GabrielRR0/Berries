// ---------- Funciones ----------
// Sin los decimales que sobran al restar.
export const round = (value: number) => Math.round(value * 1e8) / 1e8
