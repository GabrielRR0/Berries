// ---------- Importaciones ----------
import type { CreateTransactionParams } from '../../../../services/transactions/interfaces/transactions.interface'
import type { TransferParams, Wallet } from '../../../../services/wallets/interfaces/wallets.interface'
import type { ImportRow, ParsedImport } from '../../shared/types'
import type { ImportGroupId } from '../../shared/types'

// ---------- Interfaces y tipos ----------
// Moneda -> id de la billetera elegida.
export type WalletChoice = Record<string, string>

// Billeteras del otro lado de una orden P2P que no dice la moneda local (estado de cuenta):
// a donde llega el dinero al vender USDT y de donde sale al comprar.
export interface P2pWallets {
  sellTo: string
  buyFrom: string
}

// Campo para escribir el monto del otro lado de una orden P2P (el estado de cuenta no lo trae).
export interface AmountInput {
  currency: string
  // "llegaron" (venta) o "salieron" (compra), para la etiqueta.
  verb: string
  value: number | null
}

// Lo que movio una transferencia, en las monedas de sus billeteras (para el resumen).
export interface PlannedFlow {
  from: string
  to: string
  sent: number
  received: number
  fee: number
}

export type PlannedOperation =
  | { type: 'transfer'; params: TransferParams }
  | { type: 'movement'; params: CreateTransactionParams }

export interface PlannedRow {
  row: ImportRow
  // null = se importa.
  skipReason: string | null
  // El saldo proyectado no alcanza: se intenta igual.
  warning: string | null
  // Algo que el archivo pide revisar (ej. una operacion no reconocida); tampoco impide importar.
  notice: string | null
  // true si la salta porque ya estaba registrada o repetida (para el resumen).
  duplicate: boolean
  // Orden P2P del estado de cuenta: el monto del otro lado, que escribe el usuario.
  amountInput: AmountInput | null
  flow: PlannedFlow | null
  operation: PlannedOperation | null
}

export interface PlanInput {
  parsed: ParsedImport
  wallets: Wallet[]
  choice: WalletChoice
  // id de fila -> huella (hash) con la que se registra.
  importKeys: ReadonlyMap<string, string>
  // Filas cuya huella ya existe en Berry.
  registeredRowIds: ReadonlySet<string>
  p2pWallets?: P2pWallets
  // id de fila -> monto escrito a mano del otro lado de una orden P2P.
  manualAmounts?: ReadonlyMap<string, number>
  // Tipos de movimiento desactivados en "Qué importar".
  excluded?: ReadonlySet<ImportGroupId>
}

// Lo que se comparte al planear cada fila.
export interface PlanContext {
  input: PlanInput
  // De donde vino, para el detalle.
  source: string
  walletById: Map<string, Wallet>
  // Saldo proyectado de cada billetera; cambia fila a fila.
  balances: Map<string, number>
  // huella -> primera fila del archivo que la trae.
  firstLines: Map<string, number>
}
