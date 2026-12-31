/// <reference types="node" />
import { webcrypto } from 'node:crypto'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { checkDuplicates, createTransactionsBulk } from '../../../services/transactions/transactions.service'
import { transferBetweenWallets } from '../../../services/wallets/wallets.service'
import { useTransactionsStore } from '../../../stores/transactions.store'
import { useWalletsStore } from '../../../stores/wallets.store'
import { binanceRows, buildXlsx } from '../../../utils/fileImport/reading/specs/xlsxFixture'
import { hashFingerprint } from '../../../utils/screenshotScan/rowFingerprint'
import { RATE_LIMIT_WAIT_MS, useFileImport } from '../useFileImport'

vi.mock('../../../services/transactions/transactions.service', () => ({
  createTransactionsBulk: vi.fn(),
  checkDuplicates: vi.fn(),
}))
vi.mock('../../../services/wallets/wallets.service', () => ({ transferBetweenWallets: vi.fn() }))
const showToast = vi.fn()
vi.mock('../../toast/useToast', () => ({ useToast: () => ({ showToast }) }))

const USDT = { id: 'w-usdt', name: 'Binance', currency: 'USDT', balance: 500, createdAt: '2026-01-01T00:00:00Z' }
const BS = { id: 'w-bs', name: 'BDV', currency: 'VEF', balance: 0, createdAt: '2026-01-01T00:00:00Z' }
const USD = { id: 'w-usd', name: 'Zinli', currency: 'USD', balance: 0, createdAt: '2026-01-01T00:00:00Z' }

const SELL_A = ['20000000000000000002', 'Sell', 'USDT', 'VES', '10927.966', '998.9', '10.94', '', '', '0.06', 'VENDEDOR_UNO', 'Completed', '2026-11-05 10:54:27']
const SELL_B = ['20000000000000000003', 'Sell', 'USDT', 'VES', '9829.675', '988.901', '9.93', '', '', '0.06', 'VendedorTres', 'Completed', '2026-11-05 20:39:18']

function binanceFile(orders: string[][]): File {
  return new File([buildXlsx(binanceRows(orders), { firstColumn: 2 }) as BlobPart], 'binance(UTC--4).xlsx')
}

class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

describe('useFileImport', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    const wallets = useWalletsStore()
    wallets.wallets = [USDT, BS, USD]
    vi.spyOn(wallets, 'fetchWallets').mockResolvedValue(undefined)
    vi.spyOn(useTransactionsStore(), 'fetchTransactions').mockResolvedValue(undefined)
    showToast.mockReset()
    vi.mocked(checkDuplicates).mockReset().mockResolvedValue(new Set())
    vi.mocked(createTransactionsBulk).mockReset().mockResolvedValue([])
    vi.mocked(transferBetweenWallets).mockReset().mockResolvedValue({ fromWallet: USDT, toWallet: BS })
    Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true })
  })

  it('lee el archivo, elige las billeteras y salta la orden repetida en el archivo', async () => {
    const importer = useFileImport()
    await importer.loadFile(binanceFile([SELL_A, SELL_B, SELL_A]))

    expect(importer.phase.value).toBe('ready')
    expect(importer.choice.value).toEqual({ USDT: 'w-usdt', VEF: 'w-bs' })
    expect(importer.summary.value).toMatchObject({ toImport: 2, skipped: 1, duplicates: 1 })

    const outcome = await importer.runImport()
    expect(transferBetweenWallets).toHaveBeenCalledTimes(2)
    expect(outcome!.imported.map((item) => item.line)).toEqual([11, 12])
    expect(outcome!.skipped).toEqual([
      {
        line: 13,
        label: 'Venta de USDT · VENDEDOR_UNO',
        reference: '20000000000000000002',
        reason: 'El número de orden 20000000000000000002 se repite: ya viene en la fila 11 del archivo.',
      },
    ])
  })

  it('una orden ya registrada en Berry se salta y el resumen dice por que', async () => {
    const registered = await hashFingerprint('p2p|20000000000000000002')
    vi.mocked(checkDuplicates).mockResolvedValue(new Set([registered!]))
    const importer = useFileImport()
    await importer.loadFile(binanceFile([SELL_A, SELL_B]))

    const outcome = await importer.runImport()
    expect(transferBetweenWallets).toHaveBeenCalledTimes(1)
    expect(outcome!.skipped[0]!.reason).toMatch(/ya estaba registrada en Berry/)
  })

  it('un 409 del servidor (otra pestana la importo) cuenta como saltada, no como error', async () => {
    vi.mocked(transferBetweenWallets).mockRejectedValueOnce(new ApiError('ya estaba', 409))
    vi.mocked(transferBetweenWallets).mockRejectedValueOnce(new ApiError('Saldo insuficiente para esta transferencia', 400))
    const importer = useFileImport()
    await importer.loadFile(binanceFile([SELL_A, SELL_B]))

    const outcome = await importer.runImport()
    expect(outcome!.skipped).toEqual([
      { line: 11, label: 'Venta de USDT · VENDEDOR_UNO', reference: '20000000000000000002', reason: 'Ya estaba registrada en Berry.' },
    ])
    expect(outcome!.failed).toEqual([
      { line: 12, label: 'Venta de USDT · VendedorTres', reference: '20000000000000000003', reason: 'Saldo insuficiente para esta transferencia' },
    ])
  })

  it('un doble clic en importar no registra dos veces', async () => {
    const importer = useFileImport()
    await importer.loadFile(binanceFile([SELL_A]))

    const first = importer.runImport()
    const second = importer.runImport()
    await Promise.all([first, second])
    expect(await second).toBeNull()
    expect(transferBetweenWallets).toHaveBeenCalledTimes(1)
  })

  it('no se pueden cambiar las billeteras mientras importa', async () => {
    let release!: () => void
    vi.mocked(transferBetweenWallets).mockImplementationOnce(
      () => new Promise((resolve) => (release = () => resolve({ fromWallet: USDT, toWallet: BS }))),
    )
    const importer = useFileImport()
    await importer.loadFile(binanceFile([SELL_A]))
    const running = importer.runImport()
    importer.chooseWallet('VEF', 'w-usd')
    expect(importer.choice.value.VEF).toBe('w-bs')
    await vi.waitFor(() => expect(release).toBeDefined())
    release()
    await running
  })

  it('una lectura que termina tarde no pisa el archivo elegido despues', async () => {
    let releaseFirst!: (value: Set<string>) => void
    vi.mocked(checkDuplicates).mockImplementationOnce(() => new Promise((resolve) => (releaseFirst = resolve)))
    const importer = useFileImport()
    const first = importer.loadFile(binanceFile([SELL_A]))
    await vi.waitFor(() => expect(releaseFirst).toBeDefined())
    await importer.loadFile(binanceFile([SELL_A, SELL_B]))
    releaseFirst(new Set())
    await first
    expect(importer.parsed.value!.rows).toHaveLength(2)
  })

  it('al salir de la pantalla a mitad de camino no envia las que faltan y lo informa', async () => {
    const importer = useFileImport()
    await importer.loadFile(binanceFile([SELL_A, SELL_B]))
    vi.mocked(transferBetweenWallets).mockImplementationOnce(async () => {
      importer.cancel()
      return { fromWallet: USDT, toWallet: BS }
    })

    const outcome = await importer.runImport()
    expect(transferBetweenWallets).toHaveBeenCalledTimes(1)
    expect(outcome!.interrupted).toBe(true)
    expect(outcome!.failed.map((item) => item.line)).toEqual([12])
  })

  it('un 429 por el limite de envios por minuto espera y reintenta, sin contarlo como error', async () => {
    const importer = useFileImport()
    await importer.loadFile(binanceFile([SELL_A, SELL_B]))
    vi.useFakeTimers()
    try {
      vi.mocked(transferBetweenWallets).mockRejectedValueOnce(new ApiError('Demasiadas solicitudes', 429))
      const running = importer.runImport()
      await vi.advanceTimersByTimeAsync(0)
      expect(importer.throttled.value).toBe(true)
      expect(transferBetweenWallets).toHaveBeenCalledTimes(1)

      await vi.advanceTimersByTimeAsync(RATE_LIMIT_WAIT_MS)
      const outcome = await running
      expect(importer.throttled.value).toBe(false)
      expect(transferBetweenWallets).toHaveBeenCalledTimes(3)
      expect(outcome!.imported.map((item) => item.line)).toEqual([11, 12])
      expect(outcome!.failed).toEqual([])
    } finally {
      vi.useRealTimers()
    }
  })

  it('salir de la pantalla durante la espera del 429 no envia nada mas y lo informa', async () => {
    const importer = useFileImport()
    await importer.loadFile(binanceFile([SELL_A, SELL_B]))
    vi.useFakeTimers()
    try {
      vi.mocked(transferBetweenWallets).mockRejectedValueOnce(new ApiError('Demasiadas solicitudes', 429))
      const running = importer.runImport()
      await vi.advanceTimersByTimeAsync(0)
      importer.cancel()
      const outcome = await running
      expect(transferBetweenWallets).toHaveBeenCalledTimes(1)
      expect(outcome!.interrupted).toBe(true)
      expect(outcome!.failed.map((item) => [item.line, item.reason])).toEqual([
        [11, 'No se importó: saliste de la pantalla antes de terminar.'],
        [12, 'No se importó: saliste de la pantalla antes de terminar.'],
      ])
    } finally {
      vi.useRealTimers()
    }
  })

  it('si no se puede comprobar que ya estaba registrado, no deja importar como si todo fuera nuevo', async () => {
    vi.mocked(checkDuplicates).mockRejectedValueOnce(new ApiError('Error del servidor', 500))
    const importer = useFileImport()
    await importer.loadFile(binanceFile([SELL_A]))
    expect(vi.mocked(checkDuplicates).mock.calls[0]![1]).toEqual({ strict: true })
    expect(importer.phase.value).toBe('idle')
    expect(importer.error.value).toBe('Error del servidor')
    expect(showToast).toHaveBeenCalledWith('Error del servidor', 'error')
    expect(importer.canImport.value).toBe(false)
  })

  it('sin huellas (navegador sin cifrado en esta conexion) no deja importar', async () => {
    Object.defineProperty(globalThis, 'crypto', { value: {}, configurable: true })
    const importer = useFileImport()
    await importer.loadFile(binanceFile([SELL_A]))
    expect(importer.phase.value).toBe('idle')
    expect(importer.error.value).toMatch(/no puede comprobar repetidos/)
  })

  it('si otra pestana esta importando, no envia nada, vuelve a la revision y lo explica', async () => {
    vi.stubGlobal('navigator', { locks: { request: async (_n: string, _o: object, callback: (lock: null) => Promise<void>) => callback(null) } })
    try {
      const importer = useFileImport()
      await importer.loadFile(binanceFile([SELL_A]))
      expect(await importer.runImport()).toBeNull()
      expect(transferBetweenWallets).not.toHaveBeenCalled()
      expect(importer.phase.value).toBe('ready')
      expect(importer.error.value).toMatch(/otra pestaña/)
      // El bloqueo se avisa con la notificacion de Berry, no con una ventana del navegador.
      expect(showToast).toHaveBeenCalledWith(expect.stringMatching(/otra pestaña/), 'error')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('un archivo que no se reconoce vuelve al inicio con el motivo', async () => {
    const importer = useFileImport()
    await importer.loadFile(new File(['a,b\n1,2'], 'x.csv'))
    await nextTick()
    expect(importer.phase.value).toBe('idle')
    expect(importer.error.value).toMatch(/No se reconocieron las columnas/)
  })

  it('orden P2P del estado de cuenta: recuerda la billetera elegida y se importa al escribir el monto', async () => {
    localStorage.clear()
    const ledger = new File(
      [
        buildXlsx([
          ['ID de usuario', 'Tiempo', 'Cuenta', 'Operación', 'Moneda', 'Cambio', 'Observación'],
          ['1', '2026-11-06 13:16:20', 'Spot', 'P2P Trading', 'USDT', '148.14', '20000000000000000004'],
        ]) as BlobPart,
      ],
      'Binance-Historial-de-transacciones(UTC--4).xlsx',
    )
    const importer = useFileImport()
    await importer.loadFile(ledger)
    // Vienen apagadas porque les falta el monto en USD/Bs: no piden nada hasta encenderlas.
    expect(importer.groups.value.map((group) => [group.id, group.on])).toEqual([['p2p_ledger', false]])
    expect(importer.p2pSides.value).toEqual({ sell: false, buy: false })
    expect(importer.canImport.value).toBe(false)
    importer.toggleGroup('p2p_ledger', true)
    await nextTick() // la billetera de USDT se propone al aparecer la moneda
    expect(importer.p2pSides.value).toEqual({ sell: false, buy: true })
    expect(importer.p2pWallets.value.buyFrom).toBe('w-usd')
    expect(importer.canImport.value).toBe(false)

    importer.chooseP2pWallet('buyFrom', 'w-bs')
    importer.setManualAmount(importer.parsed.value!.rows[0]!.id, 150)
    expect(importer.canImport.value).toBe(true)
    // La eleccion queda guardada para la proxima importacion.
    expect(useFileImport().p2pWallets.value.buyFrom).toBe('w-bs')

    await importer.runImport()
    expect(transferBetweenWallets).toHaveBeenCalledWith(
      expect.objectContaining({ fromWalletId: 'w-bs', toWalletId: 'w-usdt', amount: 150, convertedAmount: 148.14 }),
    )
  })

  it('apagar un tipo lo salta, se recuerda, y no se puede cambiar mientras importa', async () => {
    localStorage.clear()
    const ledger = new File(
      [
        buildXlsx([
          ['ID de usuario', 'Tiempo', 'Cuenta', 'Operación', 'Moneda', 'Cambio', 'Observación'],
          ['1', '2026-10-21 03:23:02', 'Spot', 'Simple Earn Flexible Interest', 'USDT', '0.5', 'Binance Earn'],
          ['1', '2026-12-11 04:57:52', 'Spot', 'Card - Transaction', 'USDT', '-6.96', ''],
        ]) as BlobPart,
      ],
      'Binance-Historial-de-transacciones(UTC--4).xlsx',
    )
    const importer = useFileImport()
    await importer.loadFile(ledger)
    expect(importer.summary.value.toImport).toBe(2)
    importer.toggleGroup('card', false)
    expect(importer.summary.value.toImport).toBe(1)
    expect(useFileImport().groups.value).toEqual([]) // otra pantalla, sin archivo
    const again = useFileImport()
    await again.loadFile(ledger)
    expect(again.groups.value.find((group) => group.id === 'card')!.on).toBe(false)

    let release!: () => void
    vi.mocked(createTransactionsBulk).mockImplementationOnce(() => new Promise((resolve) => (release = () => resolve([]))))
    const running = again.runImport()
    again.toggleGroup('card', true)
    expect(again.groups.value.find((group) => group.id === 'card')!.on).toBe(false)
    release()
    await running
    expect(vi.mocked(createTransactionsBulk).mock.calls[0]![0]).toHaveLength(1)
  })

  it('gastos e ingresos de una planilla van en un lote con source import', async () => {
    const importer = useFileImport()
    await importer.loadFile(new File(['Fecha;Monto;Moneda;Descripción\n2026-12-01;-10;USD;Café'], 'gastos.csv'))
    await importer.runImport()
    expect(createTransactionsBulk).toHaveBeenCalledWith([
      expect.objectContaining({
        walletId: 'w-usd',
        type: 'expense',
        amount: 10,
        category: 'Otros gastos',
        source: 'import',
        description: 'Café · Importado de Planilla de movimientos, diciembre de 2026',
      }),
    ])
  })
})
