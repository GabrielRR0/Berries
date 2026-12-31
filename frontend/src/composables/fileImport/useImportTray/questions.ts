// Que hay que preguntarle al usuario, a partir de la bandeja. Funciones puras.

// ---------- Importaciones ----------
import type { Tray, TrayItem } from '../../../services/imports/interfaces/imports.interface'

// ---------- Interfaces y tipos ----------
// incoming / outgoing: el archivo no dice de donde viene o a donde va.
// duplicate: se parece a algo ya registrado.
// missing: falta una billetera o un monto (se responde fila por fila).
export type QuestionType = 'incoming' | 'outgoing' | 'duplicate' | 'missing'

export interface Question {
  key: string
  type: QuestionType
  items: TrayItem[]
}

// ---------- Funciones ----------
function typeOf(item: TrayItem): QuestionType {
  if (item.status === 'possible_duplicate') return 'duplicate'
  if (item.kind === 'transfer' || !item.walletId) return 'missing'
  return item.kind === 'income' ? 'incoming' : 'outgoing'
}

// Las parecidas se preguntan juntas, salvo lo que necesita un dato propio de cada fila.
export function buildQuestions(tray: Tray): Question[] {
  const groups = new Map<string, Question>()
  for (const item of tray.items) {
    if (item.status !== 'needs_info' && item.status !== 'possible_duplicate') continue
    const type = typeOf(item)
    const key = type === 'missing' ? item.id : `${type}|${item.questionKey}`
    const group = groups.get(key)
    if (group) group.items.push(item)
    else groups.set(key, { key, type, items: [item] })
  }
  // Primero las que resuelven mas filas de una vez.
  return [...groups.values()].sort((a, b) => b.items.length - a.items.length)
}

export function readyItems(tray: Tray): TrayItem[] {
  return tray.items.filter((item) => item.status === 'ready')
}

export function countByStatus(tray: Tray, status: TrayItem['status']): number {
  return tray.items.filter((item) => item.status === status).length
}
