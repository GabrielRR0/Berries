import type { PlannedRow } from './importPlan'

// Cifras para la vista previa: cuanto se importa, cuanto se salta, el rango de fechas y,
// para ordenes P2P, cuanto se vendio/compro y a que precio promedio.

export interface FlowTotal {
  // "USDT -> VEF"
  from: string
  to: string
  count: number
  sent: number
  received: number
  fees: number
  // Unidades de la moneda local por USDT (el precio de la orden), promedio ponderado.
  averagePrice: number | null
}

export interface ImportSummary {
  total: number
  toImport: number
  skipped: number
  duplicates: number
  // Filas cuyo saldo proyectado no alcanza.
  warnings: number
  // Filas que el archivo pide revisar (operacion no reconocida...).
  notices: number
  // Ordenes P2P a las que les falta el monto del otro lado (lo escribe el usuario).
  missingAmounts: number
  incomes: { count: number; byCurrency: Record<string, number> }
  expenses: { count: number; byCurrency: Record<string, number> }
  flows: FlowTotal[]
  firstDate: string | null
  lastDate: string | null
}

export function summarizePlan(planned: PlannedRow[]): ImportSummary {
  const summary: ImportSummary = {
    total: planned.length,
    toImport: 0,
    skipped: 0,
    duplicates: 0,
    warnings: 0,
    notices: 0,
    missingAmounts: 0,
    incomes: { count: 0, byCurrency: {} },
    expenses: { count: 0, byCurrency: {} },
    flows: [],
    firstDate: null,
    lastDate: null,
  }
  const flows = new Map<string, FlowTotal>()

  for (const item of planned) {
    if (!item.operation) {
      if (item.amountInput) summary.missingAmounts += 1
      summary.skipped += 1
      if (item.duplicate) summary.duplicates += 1
      continue
    }
    summary.toImport += 1
    if (item.warning) summary.warnings += 1
    if (item.notice) summary.notices += 1
    const { row } = item
    if (row.occurredOn) {
      if (!summary.firstDate || row.occurredOn < summary.firstDate) summary.firstDate = row.occurredOn
      if (!summary.lastDate || row.occurredOn > summary.lastDate) summary.lastDate = row.occurredOn
    }

    if (item.flow) {
      const { from, to } = item.flow
      const key = `${from}>${to}`
      const flow = flows.get(key) ?? { from, to, count: 0, sent: 0, received: 0, fees: 0, averagePrice: null }
      flow.count += 1
      flow.sent += item.flow.sent
      flow.received += item.flow.received
      flow.fees += item.flow.fee
      flows.set(key, flow)
    } else {
      const bucket = row.kind === 'income' ? summary.incomes : summary.expenses
      const currency = row.currency ?? ''
      bucket.count += 1
      bucket.byCurrency[currency] = (bucket.byCurrency[currency] ?? 0) + row.amount
    }
  }

  for (const flow of flows.values()) {
    // Precio = moneda local por USDT, sea venta (USDT -> Bs) o compra (USD -> USDT).
    if (flow.from === 'USDT' && flow.sent > 0) flow.averagePrice = flow.received / flow.sent
    else if (flow.to === 'USDT' && flow.received > 0) flow.averagePrice = flow.sent / flow.received
  }
  summary.flows = [...flows.values()]
  return summary
}

export type PreviewFilter = 'all' | 'import' | 'skip' | 'warning' | 'missing'

export function filterPlanned(planned: PlannedRow[], filter: PreviewFilter): PlannedRow[] {
  if (filter === 'import') return planned.filter((entry) => entry.operation !== null)
  if (filter === 'skip') return planned.filter((entry) => entry.operation === null)
  if (filter === 'missing') return planned.filter((entry) => entry.amountInput !== null)
  if (filter === 'warning') return planned.filter((entry) => entry.warning !== null || entry.notice !== null)
  return planned
}

export interface ReasonGroup<T> {
  reason: string
  items: T[]
}

// Agrupa por motivo (en el orden en que aparece cada uno por primera vez): un estado de cuenta
// puede saltar cientos de filas por el mismo motivo y el resumen no debe ser una lista eterna.
export function groupByReason<T extends { reason: string }>(items: T[]): ReasonGroup<T>[] {
  const groups = new Map<string, T[]>()
  for (const item of items) groups.set(item.reason, [...(groups.get(item.reason) ?? []), item])
  return [...groups].map(([reason, grouped]) => ({ reason, items: grouped }))
}
