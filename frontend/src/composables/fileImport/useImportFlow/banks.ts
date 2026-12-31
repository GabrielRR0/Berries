// Lo que Berry sabe de cada banco antes de ver el archivo. Para agregar uno: una entrada aqui.

// ---------- Interfaces y tipos ----------
export type BankId = 'bdv' | 'zinli' | 'binance' | 'sheet'

// Una pregunta de billetera: la de una moneda, o el otro lado de las ordenes P2P.
export type WalletQuestion =
  | { kind: 'currency'; currency: string; title: string; hints: string[] }
  | { kind: 'p2p'; side: 'sellTo' | 'buyFrom'; title: string }

export interface BankOption {
  id: BankId
  name: string
  format: string
  // Formatos que se reconocen como de este banco (para avisar si el archivo es de otro).
  profiles: string[]
  questions: WalletQuestion[]
  // Como conseguir el archivo.
  howTo: string[]
}

// ---------- Constantes ----------
export const BANKS: BankOption[] = [
  {
    id: 'bdv',
    name: 'Banco de Venezuela',
    format: 'PDF',
    profiles: ['bdv_statement'],
    questions: [{ kind: 'currency', currency: 'VEF', title: '¿Dónde guardo los bolívares?', hints: ['bdv', 'venezuela'] }],
    howTo: ['Descarga el estado de cuenta en PDF desde tu banco.', 'Usa el archivo original: una foto o un escaneo no sirven.'],
  },
  {
    id: 'zinli',
    name: 'Zinli',
    format: 'PDF',
    profiles: ['zinli_statement'],
    questions: [{ kind: 'currency', currency: 'USD', title: '¿Dónde guardo los dólares de Zinli?', hints: ['zinli'] }],
    howTo: ['Descarga el "Resumen de movimientos" del mes en PDF.', 'Sube un mes a la vez.'],
  },
  {
    id: 'binance',
    name: 'Binance',
    format: 'Excel o CSV',
    profiles: ['binance_c2c', 'binance_ledger'],
    questions: [
      { kind: 'currency', currency: 'USDT', title: '¿Dónde guardo tus USDT?', hints: ['binance'] },
      { kind: 'p2p', side: 'sellTo', title: 'Cuando vendes USDT, ¿a dónde llega la plata?' },
      { kind: 'p2p', side: 'buyFrom', title: 'Cuando compras USDT, ¿de dónde sale?' },
    ],
    howTo: ['Ventas y compras: Órdenes → P2P → Exportar.', 'Todo lo demás: Billetera → Historial de transacciones → Exportar.'],
  },
  {
    id: 'sheet',
    name: 'Otro banco o Excel',
    format: 'Excel o CSV',
    profiles: ['generic'],
    questions: [],
    howTo: ['El archivo necesita las columnas Fecha y Monto (o Cargo y Abono).', 'Si tu banco da Excel o CSV, casi siempre sirve tal cual.'],
  },
]
