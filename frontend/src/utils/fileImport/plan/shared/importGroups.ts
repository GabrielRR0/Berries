import type { ParsedImport } from '../../shared/types'
import type { ImportGroupId } from '../../shared/types'

export interface ImportGroupInfo {
  id: ImportGroupId
  label: string
  description: string
  // Como viene si el usuario nunca lo toco.
  defaultOn: boolean
  // Nunca se importa (no cambia el saldo): se muestra como informacion, sin interruptor.
  locked: boolean
  // Al grupo le faltan datos para quedar completo (se muestra destacado).
  incomplete: boolean
}

function group(id: ImportGroupId, label: string, description: string, extra: Partial<ImportGroupInfo> = {}): ImportGroupInfo {
  return { id, label, description, defaultOn: true, locked: false, incomplete: false, ...extra }
}

// En el orden en que se muestran.
export const IMPORT_GROUPS: readonly ImportGroupInfo[] = [
  group('p2p_orders', 'Órdenes P2P', 'Transferencias entre Binance y tu banco o Zinli, con los dos montos.'),
  group(
    'p2p_ledger',
    'Órdenes P2P',
    'Datos incompletos: el estado de cuenta solo trae los USDT, no cuántos Bs o USD pagaste o recibiste. Tendrás que escribir ese monto en cada fila, o importar el «Historial de órdenes P2P», que sí lo trae.',
    { defaultOn: false, incomplete: true },
  ),
  group('interest', 'Intereses de Earn', 'Ganancias de Simple Earn: se registran como ingresos.'),
  group('binance_pay', 'Binance Pay', 'Pagos enviados (gasto) y recibidos (ingreso).'),
  group('card', 'Tarjeta Binance', 'Compras con la tarjeta (gasto) y sus reembolsos (ingreso).'),
  group('remittance', 'Comisiones de remesa', 'Lo que cobró Binance por remesas P2P: se registra como gasto.'),
  group('deposit_withdraw', 'Depósitos y retiros', 'Si son entre tus propias billeteras, mejor desactívalos y regístralos como transferencia.'),
  group('other', 'Otras operaciones', 'Operaciones que Berry no reconoce: se registran como ingreso o gasto según el signo.'),
  group('income', 'Ingresos', 'Filas de la planilla que suman a tu saldo.'),
  group('expense', 'Gastos', 'Filas de la planilla que restan de tu saldo.'),
  group('bank_expense', 'Pagos y envíos', 'Dinero que salió de la cuenta: se registra como gasto.'),
  group('bank_fee', 'Comisiones del banco', 'Cada comisión como su propio gasto.'),
  group(
    'bank_income',
    'Dinero recibido',
    'Puede venir de una venta de USDT o de otra cuenta tuya. Actívalo solo si es un ingreso de verdad y no lo importaste ya desde Binance.',
    { defaultOn: false, incomplete: true },
  ),
  group('wallet_topup', 'Recargas', 'Dinero que metiste desde otra cuenta tuya: regístralo como transferencia.', { defaultOn: false, incomplete: true }),
  group('wallet_send', 'Envíos', 'Pueden ser compras de USDT. Actívalos solo si fueron un gasto y no los importaste ya desde Binance.', {
    defaultOn: false,
    incomplete: true,
  }),
  group('internal', 'Movimientos internos de Binance', 'Entre Spot, Fondos y Earn: tu saldo total no cambia, por eso no se importan.', {
    defaultOn: false,
    locked: true,
  }),
]

const BY_ID = new Map(IMPORT_GROUPS.map((info) => [info.id, info]))

export type ImportGroupPreference = Partial<Record<ImportGroupId, boolean>>

export function isGroupOn(id: ImportGroupId, preference: ImportGroupPreference): boolean {
  const info = BY_ID.get(id)
  if (!info || info.locked) return false
  return preference[id] ?? info.defaultOn
}

export interface ImportGroupOption extends ImportGroupInfo {
  rows: number
  on: boolean
}

// Los tipos que trae el archivo, con cuantas filas tiene cada uno.
export function groupOptions(parsed: ParsedImport, preference: ImportGroupPreference): ImportGroupOption[] {
  const counts = new Map<ImportGroupId, number>()
  for (const row of parsed.rows) counts.set(row.group, (counts.get(row.group) ?? 0) + 1)
  return IMPORT_GROUPS.filter((info) => counts.has(info.id)).map((info) => ({
    ...info,
    rows: counts.get(info.id)!,
    on: isGroupOn(info.id, preference),
  }))
}

// Grupos desactivados (los bloqueados no cuentan: sus filas ya traen su propio motivo).
export function excludedGroups(parsed: ParsedImport, preference: ImportGroupPreference): Set<ImportGroupId> {
  const out = new Set<ImportGroupId>()
  for (const row of parsed.rows) {
    const info = BY_ID.get(row.group)
    if (info && !info.locked && !isGroupOn(row.group, preference)) out.add(row.group)
  }
  return out
}

export function excludedReason(id: ImportGroupId): string {
  return `Desactivaste «${BY_ID.get(id)?.label ?? id}» en Qué importar.`
}

export function isImportGroupId(value: string): value is ImportGroupId {
  return BY_ID.has(value as ImportGroupId)
}

// Un archivo con un solo tipo, activo, no necesita la seccion; si hay algo apagado o bloqueado, si
// (si no, un tipo apagado por defecto no se podria encender).
export function needsGroupToggles(groups: ImportGroupOption[]): boolean {
  return groups.length > 1 || groups.some((option) => !option.on || option.locked)
}
