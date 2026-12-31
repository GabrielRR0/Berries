// Que significa cada "Operacion" del estado de cuenta. Para una nueva, agregar una regla.

// ---------- Importaciones ----------
import type { ImportGroupId } from '../../../../../shared/types'
import { DEFAULT_CATEGORY } from '../../../../shared/categories'
import { P2P_TRADING } from '../shared/patterns'
import type { Classified, LedgerEntry } from '../shared/types'

// ---------- Interfaces y tipos ----------
interface Rule {
  matches: (entry: LedgerEntry) => boolean
  group: ImportGroupId
  label: (entry: LedgerEntry, income: boolean) => string
  notice?: string
  skipReason?: string
}

// ---------- Constantes ----------
// Plata que solo cambia de lugar dentro de Binance (Spot <-> Earn, Spot <-> Funding).
const INTERNAL =
  /(simple earn (flexible|locked) (subscription|redemption))|(savings (purchase|redemption))|(staking (purchase|redemption))|(transfer between)|(main and funding)|(transfer (in|out|to|from) (spot|funding|earn))/
const INTEREST = /(interest|distribution|airdrop|cashback|rebate|reward)/
const CARD = /^card transaction$/
const PAY_TRANSFER = /^(transfer|binance pay|pay)$/
const DEPOSIT = /^deposit$/
const WITHDRAW = /^withdraw(al)?$/
const OWN_WALLET_HINT = 'Si es entre tus propias billeteras, omítelo y regístralo como transferencia.'

const RULES: Rule[] = [
  {
    matches: (entry) => INTERNAL.test(entry.kind),
    group: 'internal',
    label: (entry) => entry.operation,
    skipReason: 'Movimiento interno de Binance (entre Spot y Earn/Funding): tu saldo total no cambia.',
  },
  {
    matches: (entry) => P2P_TRADING.test(entry.kind),
    group: 'p2p_ledger',
    label: (_, income) => (income ? 'Compra P2P de USDT' : 'Venta P2P de USDT'),
  },
  {
    matches: (entry) => INTEREST.test(entry.kind),
    group: 'interest',
    label: (entry) => (/simple earn/.test(entry.kind) ? 'Interés de Simple Earn' : entry.operation),
  },
  {
    matches: (entry) => CARD.test(entry.kind),
    group: 'card',
    label: (_, income) => (income ? 'Reembolso de tarjeta Binance' : 'Pago con tarjeta Binance'),
  },
  {
    matches: (entry) => PAY_TRANSFER.test(entry.kind) && /binance pay/i.test(entry.remark),
    group: 'binance_pay',
    label: (_, income) => (income ? 'Binance Pay recibido' : 'Binance Pay enviado'),
  },
  { matches: (entry) => DEPOSIT.test(entry.kind), group: 'deposit_withdraw', label: () => 'Depósito en Binance', notice: OWN_WALLET_HINT },
  { matches: (entry) => WITHDRAW.test(entry.kind), group: 'deposit_withdraw', label: () => 'Retiro de Binance', notice: OWN_WALLET_HINT },
]

// ---------- Funciones ----------
function unknownOperation(entry: LedgerEntry, income: boolean): Rule {
  return {
    matches: () => true,
    group: 'other',
    label: () => entry.operation,
    notice: `Operación "${entry.operation}" no reconocida: se registra como ${income ? 'ingreso' : 'gasto'}. Revísala.`,
  }
}

export function classifyOperation(entry: LedgerEntry): Classified {
  const income = (entry.change ?? 0) > 0
  const rule = RULES.find((candidate) => candidate.matches(entry)) ?? unknownOperation(entry, income)
  return {
    group: rule.group,
    label: rule.label(entry, income),
    category: DEFAULT_CATEGORY[income ? 'income' : 'expense'],
    notice: rule.notice ?? null,
    skipReason: rule.skipReason ?? null,
  }
}
