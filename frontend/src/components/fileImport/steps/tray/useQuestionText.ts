// Como se cuenta cada pregunta y cada fila.

// ---------- Importaciones ----------
import type { Question } from '../../../../composables/fileImport/useImportTray'
import type { TrayItem } from '../../../../services/imports/interfaces/imports.interface'
import type { Wallet } from '../../../../services/wallets/interfaces/wallets.interface'
import { isoDateLabel, money } from '../../../../utils/fileImport'

// ---------- Funciones ----------
// "VEF" es el codigo; la gente dice "Bs".
function amountText(value: number, currency: string | null): string {
  return money(value, currency).replace(/VEF|Bs\.S\.?/, 'Bs')
}

export function currencyOf(wallets: Wallet[], id: string | null): string | null {
  return wallets.find((wallet) => wallet.id === id)?.currency ?? null
}

export function walletName(wallets: Wallet[], id: string | null): string {
  return wallets.find((wallet) => wallet.id === id)?.name ?? '?'
}

export function itemAmount(item: TrayItem, wallets: Wallet[]): string {
  const from = currencyOf(wallets, item.walletId)
  if (item.kind !== 'transfer') return `${item.kind === 'income' ? '+' : '−'}${amountText(item.amount ?? 0, from)}`
  const to = currencyOf(wallets, item.counterWalletId)
  const sent = item.amount === null ? '?' : amountText(item.amount, from)
  const received = item.counterAmount === null ? '?' : amountText(item.counterAmount, to)
  return `${sent} → ${received}`
}

export function itemDate(item: TrayItem): string {
  return isoDateLabel(item.occurredOn)
}

export function questionTitle(question: Question): string {
  const many = question.items.length > 1
  const count = question.items.length
  if (question.type === 'incoming') {
    return many ? `Te llegaron ${count} abonos iguales y no sé de dónde. ¿Qué son?` : 'Te llegó este dinero y no sé de dónde. ¿Qué es?'
  }
  if (question.type === 'outgoing') {
    return many ? `Salieron ${count} envíos iguales y no sé a dónde. ¿Qué son?` : 'Enviaste este dinero y no sé a dónde. ¿Qué fue?'
  }
  if (question.type === 'duplicate') {
    return many ? `Estos ${count} se parecen a movimientos que ya tienes` : 'Este se parece a un movimiento que ya tienes'
  }
  return 'A este le falta un dato'
}
