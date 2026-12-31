// Una fila del archivo ya interpretada: que movimiento es, con que montos, y el texto con
// todas las columnas que no tienen un campo propio en Berry (va al detalle del movimiento).
// "Qué importar": cada fila pertenece a un tipo de movimiento y el usuario activa o desactiva
// tipos enteros (ej. solo gastos e ingresos, sin las ordenes P2P). Lo elegido se recuerda.
export type ImportGroupId =
  | 'p2p_orders'
  | 'p2p_ledger'
  | 'interest'
  | 'binance_pay'
  | 'card'
  | 'remittance'
  | 'deposit_withdraw'
  | 'other'
  | 'internal'
  | 'income'
  | 'expense'
  | 'bank_expense'
  | 'bank_fee'
  | 'bank_income'
  | 'wallet_topup'
  | 'wallet_send'

export type ImportKind = 'transfer' | 'income' | 'expense'

export type ImportProfileId = 'binance_c2c' | 'binance_ledger' | 'generic' | 'bdv_statement' | 'zinli_statement'

export interface ImportRow {
  id: string
  // Numero de fila tal como se ve en Excel (o linea del CSV).
  line: number
  kind: ImportKind
  // Resumen corto para la lista ("Venta de USDT · VENDEDOR_UNO").
  label: string
  // Instante en ISO; null si la fecha no se pudo leer.
  occurredAt: string | null
  // Fecha y hora locales tal como venian (para la huella y para mostrarlas).
  occurredOn: string | null
  time: string | null
  // Fecha y hora con segundos tal como venian ("2026-11-05 10:54:27"); null si no hay hora.
  stamp: string | null
  // Transferencia: lo que sale de la billetera en `fromCurrency` (sin comision), la comision
  // (cobrada en esa misma billetera) y lo que llega a la de `toCurrency`.
  // Gasto / ingreso: `amount` en `currency`, sin comision.
  amount: number
  fee: number
  convertedAmount: number | null
  fromCurrency: string | null
  toCurrency: string | null
  currency: string | null
  // Gasto / ingreso.
  category: string
  // Nombre de billetera que trae el archivo (planilla generica); se busca entre las del usuario.
  walletName: string | null
  // Numero de orden o referencia: identifica la fila (dos filas con el mismo se saltan).
  reference: string | null
  // Columnas sin campo propio, ya formateadas ("Contraparte: X · Estado: Completed").
  detail: string
  // Motivo por el que el archivo ya dice que no se importa (orden cancelada, monto invalido...).
  skipReason: string | null
  // Algo que conviene revisar aunque la fila se importe (ej. una operacion no reconocida).
  notice: string | null
  // Orden P2P del estado de cuenta de Binance: solo se conoce el lado en USDT. 'sell' = salieron
  // USDT (el otro lado es donde llego el dinero), 'buy' = llegaron USDT (el otro lado es de donde
  // salio). La billetera del otro lado sale de la configuracion P2P y su monto lo escribe el usuario.
  p2pSide: 'sell' | 'buy' | null
  // Tipo de movimiento para "Qué importar" (ver importGroups.ts): se activa o desactiva entero.
  group: ImportGroupId
  // Huella propia del banco (cuando la referencia sola no basta) y otras con las que el mismo
  // movimiento pudo registrarse antes (desde una captura).
  fingerprint?: string
  alternateFingerprints?: string[]
}

// Comprobacion de un estado de cuenta contra los saldos y totales que declara el banco.
export interface StatementCheck {
  ok: boolean
  problems: string[]
  opening: number | null
  closing: number | null
}

export interface ParsedImport {
  profile: ImportProfileId
  // Como se reconocio el archivo ("Historial de órdenes P2P de Binance").
  title: string
  rows: ImportRow[]
  // Palabras para adivinar la billetera (ej. "zinli").
  walletHints?: string[]
  check?: StatementCheck
}

// Un trozo de texto de un PDF con su posicion (origen abajo a la izquierda).
export interface PdfItem {
  page: number
  x: number
  y: number
  width: number
  text: string
}
