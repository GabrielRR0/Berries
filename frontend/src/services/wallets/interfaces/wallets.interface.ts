// Formas publicas del dominio wallets - lo que stores/componentes conocen y
// usan. La forma "sobre el cable" (WalletWire/TransferResultWire) y
// WalletsApiError son detalle de implementacion de wallets.service.ts.
export interface Wallet {
  id: string
  name: string
  currency: string
  balance: number
  createdAt: string
}

export interface TransferParams {
  fromWalletId: string
  toWalletId: string
  amount: number
  fee?: number
  // Requerido solo cuando from/to tienen moneda distinta - el backend
  // responde 400 si falta en ese caso (ver TransferForm.vue).
  convertedAmount?: number
  // undefined = "ahora" (el backend resuelve el default) - pedido explicito
  // del usuario: poder backdatear una transferencia igual que un movimiento
  // manual.
  occurredAt?: string
  // Solo para transferencias que vienen de una captura: hash para detectar que ya se
  // registraron, y una nota (ej. la orden P2P y la contraparte) que se agrega a la descripcion.
  importKey?: string
  referenceOut?: string
  referenceIn?: string
  note?: string
}

// Cartola de una billetera (GET /api/wallets/{id}/statement): sus movimientos con el
// saldo justo antes y justo despues de cada uno. `entries` viene del mas reciente al
// mas antiguo. `openingBalance` es lo que ya habia antes del primer movimiento
// registrado (saldo inicial, ajustes directos...): saldo actual menos el neto de todos
// los movimientos.
export interface WalletStatementEntry {
  id: string
  type: 'income' | 'expense'
  amount: number
  balanceBefore: number
  balanceAfter: number
  category: string
  description: string | null
  occurredAt: string
  source: string
  transferId: string | null
  referenceAmountUsd: number | null
}

export interface WalletStatement {
  walletId: string
  walletName: string
  currency: string
  currentBalance: number
  openingBalance: number
  entries: WalletStatementEntry[]
}

export interface TransferResult {
  fromWallet: Wallet
  toWallet: Wallet
}

// Edicion de una transferencia ya existente - pedido explicito del usuario
// ("que se pueda editar esto [la fecha] y también los montos"). A diferencia
// de TransferParams, occurredAt es obligatorio (mismo criterio de "todos los
// campos" que UpdateTransactionParams) y no incluye from/to wallet: cambiar
// las billeteras sigue requiriendo eliminar y recrear la transferencia.
export interface TransferUpdateParams {
  amount: number
  occurredAt: string
  fee?: number
  convertedAmount?: number
}

// Lo que TransactionList.vue conoce de una transferencia fusionada (sus dos
// patas + comision opcional, ver listItems en ese componente) y le hace
// falta a TransferForm.vue para abrir en modo edicion - vive aca (no en
// TransferForm.vue) para que TransactionList.vue no tenga que importar un
// componente de otro dominio solo por su tipo.
export interface TransferEditTarget {
  transferId: string
  fromWalletId: string
  toWalletId: string
  amount: number
  fee: number
  convertedAmount: number | null
  occurredAt: string
}
