import { describe, expect, it } from 'vitest'
import type { Wallet } from '../../../../../services/wallets/interfaces/wallets.interface'
import { cellDateToIso, findUtcOffset, parseDateCell, parseLooseNumber } from '../../../shared/cells'
import { parseCsv } from '../../../reading/sandbox/page/host/table/csv'
import { UnknownFormatError } from '../../shared/errors'
import { parseImportTable } from '..'
import { currenciesInUse, defaultP2pWallets, defaultWalletChoice, importDetail, importFingerprint, planImport } from '../../../plan/importPlan'
import { summarizePlan } from '../../../plan/shared/importSummary'
import { ImportFileError } from '../../../reading/shared/errors'
import { readTableFile } from '../../../reading'
import { readXlsxRows } from '../../../reading/sandbox/page/host/table/xlsx'
import { binanceRows, buildXlsx, ledgerRows } from '../../../reading/specs/xlsxFixture'

const FILE = 'Binance-Historial-de-órdenes-C2C-202612181714(UTC--4)_x.xlsx'

const SELL = ['20000000000000000002', 'Sell', 'USDT', 'VES', '10927.966', '998.9', '10.94', '', '', '0.06', 'VENDEDOR_UNO', 'Completed', '2026-11-05 10:54:27']
const BUY = ['20000000000000000004', 'Buy', 'USDT', 'USD', '150', '1.012', '148.22', '', '', '0.08', 'Comprador_Dos', 'Completed', '2026-11-06 13:13:35']
const CANCELLED = ['22952070146214990000', 'Sell', 'USDT', 'VES', '5000', '1000', '5', '', '', '0.06', 'Otro', 'Cancelled', '2026-11-07 09:00:00']

function wallet(id: string, name: string, currency: string, balance: number): Wallet {
  return { id, name, currency, balance, createdAt: '2026-01-01T00:00:00Z' }
}

const WALLETS = [wallet('w-usdt', 'Binance', 'USDT', 500), wallet('w-ves', 'BDV', 'VEF', 0), wallet('w-usd', 'Zinli', 'USD', 1000)]

function xlsxFile(rows: string[][], name = FILE, options: { shared?: boolean; firstColumn?: number } = { firstColumn: 2 }): File {
  return new File([buildXlsx(rows, options) as BlobPart], name)
}

async function parseBinance(orders: string[][]) {
  const rows = await readTableFile(xlsxFile(binanceRows(orders)))
  return parseImportTable(rows)
}

function plan(
  parsed: ReturnType<typeof parseImportTable>,
  options: { registered?: Set<string>; wallets?: Wallet[]; manual?: Map<string, number> } = {},
) {
  const wallets = options.wallets ?? WALLETS
  const choice = defaultWalletChoice(currenciesInUse(parsed, wallets), wallets, {})
  return planImport({
    parsed,
    wallets,
    choice,
    importKeys: new Map(parsed.rows.map((row) => [row.id, `key-${row.line}`])),
    registeredRowIds: options.registered ?? new Set(),
    p2pWallets: defaultP2pWallets(wallets, {}),
    manualAmounts: options.manual ?? new Map(),
  })
}

describe('lectura de xlsx', () => {
  it('lee textos en linea y respeta la columna y la fila de cada celda', async () => {
    const rows = await readXlsxRows(buildXlsx([['a', '', 'c'], [], ['x']], { firstColumn: 1 }))
    expect(rows).toEqual([['', 'a', '', 'c'], [], ['', 'x']])
  })

  it('lee la tabla de textos compartidos', async () => {
    const rows = await readXlsxRows(buildXlsx([['Fecha', 'Monto'], ['2026-12-01', '10']], { shared: true }))
    expect(rows).toEqual([['Fecha', 'Monto'], ['2026-12-01', '10']])
  })

  it('rechaza un .xlsx que no es un zip y un .xls antiguo', async () => {
    await expect(readTableFile(new File(['hola'], 'x.xlsx'))).rejects.toBeInstanceOf(ImportFileError)
    await expect(readTableFile(new File(['hola'], 'x.xls'))).rejects.toThrow(/\.xls antiguos/)
  })
})

describe('csv', () => {
  it('detecta punto y coma, comillas y saltos de linea dentro de una celda', () => {
    expect(parseCsv('\uFEFFFecha;Monto;Nota\r\n2026-12-01;"1.234,50";"dice ""hola"";\nchao"\r\n')).toEqual([
      ['Fecha', 'Monto', 'Nota'],
      ['2026-12-01', '1.234,50', 'dice "hola";\nchao'],
    ])
  })
})

describe('celdas', () => {
  it('lee numeros con formato espanol, ingles, signo y parentesis', () => {
    expect(parseLooseNumber('1.234,56')).toBe(1234.56)
    expect(parseLooseNumber('1,234.56')).toBe(1234.56)
    expect(parseLooseNumber('20.000')).toBe(20000)
    expect(parseLooseNumber('25,50')).toBe(25.5)
    expect(parseLooseNumber('-$ 15')).toBe(-15)
    expect(parseLooseNumber('(15,00)')).toBe(-15)
    expect(parseLooseNumber('abc')).toBeNull()
  })

  it('lee fechas ISO, dia/mes/ano y el numero de serie de Excel', () => {
    expect(parseDateCell('2026-11-05 10:54:27')).toEqual({ date: '2026-11-05', time: '10:54', seconds: 27 })
    expect(parseDateCell('05/11/26')).toEqual({ date: '2026-11-05', time: null, seconds: 0 })
    expect(parseDateCell('46331.5')).toEqual({ date: '2026-11-05', time: '12:00', seconds: 0 })
    expect(parseDateCell('31/02/2026')).toBeNull()
  })

  it('entiende la zona horaria que escribe Binance', () => {
    expect(findUtcOffset(['Periodo(UTC--4)'])).toBe(-4)
    expect(findUtcOffset(['UTC+8'])).toBe(8)
    expect(findUtcOffset(['UTC-03:00'])).toBe(-3)
    expect(findUtcOffset(['sin zona'])).toBeNull()
    expect(cellDateToIso({ date: '2026-11-05', time: '10:54', seconds: 27 }, -4)).toBe('2026-11-05T14:54:27.000Z')
  })
})

describe('historial de ordenes P2P de Binance', () => {
  it('una venta es USDT -> Bs con la comision aparte y el resto de las columnas en el detalle', async () => {
    const parsed = await parseBinance([SELL])
    expect(parsed.profile).toBe('binance_c2c')
    const [row] = parsed.rows
    expect(row).toMatchObject({
      line: 11,
      kind: 'transfer',
      fromCurrency: 'USDT',
      toCurrency: 'VEF',
      amount: 10.94,
      fee: 0.06,
      convertedAmount: 10927.966,
      occurredAt: '2026-11-05T14:54:27.000Z',
      reference: '20000000000000000002',
      skipReason: null,
    })
    expect(row!.detail).toBe(
      'Orden P2P 20000000000000000002 · Tipo de orden: Sell · Precio: 998.9 · Contraparte: VENDEDOR_UNO · Estado: Completed',
    )
  })

  it('una compra es USD -> USDT y lo recibido ya viene sin la comision, que queda escrita', async () => {
    const [row] = (await parseBinance([BUY])).rows
    expect(row).toMatchObject({ fromCurrency: 'USD', toCurrency: 'USDT', amount: 150, fee: 0, convertedAmount: 148.14 })
    expect(row!.detail).toContain('Cantidad: 148.22')
    expect(row!.detail).toContain('Comisión del tomador: 0.08')
    expect(row!.detail).toContain('Comisión descontada de los USDT recibidos')
  })

  it('la orden cancelada se salta con su motivo', async () => {
    const [row] = (await parseBinance([CANCELLED])).rows
    expect(row!.skipReason).toMatch(/Cancelled/)
  })

  it('usa la misma huella que el registro desde capturas', async () => {
    const parsed = await parseBinance([SELL])
    expect(importFingerprint(parsed.rows[0]!, parsed.profile)).toBe('p2p|20000000000000000002')
  })
})

describe('plan de importacion', () => {
  it('elige las billeteras solas, arma la transferencia y marca el detalle como importado', async () => {
    const planned = plan(await parseBinance([SELL]))
    expect(planned[0]!.operation).toEqual({
      type: 'transfer',
      params: {
        fromWalletId: 'w-usdt',
        toWalletId: 'w-ves',
        amount: 10.94,
        fee: 0.06,
        convertedAmount: 10927.966,
        occurredAt: '2026-11-05T14:54:27.000Z',
        importKey: 'key-11',
        note: expect.stringMatching(/ · Importado de Historial de órdenes P2P de Binance, noviembre de 2026$/),
      },
    })
  })

  it('un numero de orden repetido se salta diciendo en que fila ya estaba', async () => {
    const planned = plan(await parseBinance([SELL, BUY, SELL]))
    const repeated = planned.find((entry) => entry.row.line === 13)!
    expect(repeated.operation).toBeNull()
    expect(repeated.duplicate).toBe(true)
    expect(repeated.skipReason).toBe('El número de orden 20000000000000000002 se repite: ya viene en la fila 11 del archivo.')
    expect(planned.filter((entry) => entry.operation)).toHaveLength(2)
  })

  it('una orden ya registrada en Berry se salta como duplicada', async () => {
    const parsed = await parseBinance([SELL])
    const planned = plan(parsed, { registered: new Set([parsed.rows[0]!.id]) })
    expect(planned[0]!.skipReason).toMatch(/ya estaba registrada en Berry/)
    expect(summarizePlan(planned)).toMatchObject({ toImport: 0, skipped: 1, duplicates: 1 })
  })

  it('sin billetera para una moneda la fila se salta y lo dice', async () => {
    const planned = plan(await parseBinance([SELL]), { wallets: [WALLETS[0]!] })
    expect(planned[0]!.skipReason).toBe('Falta elegir la billetera en VEF.')
  })

  it('avisa cuando el saldo proyectado no alcanza, en orden cronologico', async () => {
    const poor = [wallet('w-usdt', 'Binance', 'USDT', 5), WALLETS[1]!, WALLETS[2]!]
    const planned = plan(await parseBinance([SELL, BUY]), { wallets: poor })
    // La compra (6 nov) no depende del saldo en USDT; la venta (5 nov) si y va primero.
    expect(planned.map((entry) => entry.row.line)).toEqual([11, 12])
    expect(planned[0]!.warning).toMatch(/Saldo insuficiente: a esta altura Binance tendría 5\.00 USDT/)
    expect(planned[1]!.warning).toBeNull()
  })

  it('resume cuanto se vende y a que precio promedio', async () => {
    const summary = summarizePlan(plan(await parseBinance([SELL, BUY, CANCELLED])))
    expect(summary).toMatchObject({ total: 3, toImport: 2, skipped: 1, firstDate: '2026-11-05', lastDate: '2026-11-06' })
    const sell = summary.flows.find((flow) => flow.from === 'USDT')!
    expect(sell.averagePrice).toBeCloseTo(998.9, 3)
    const buy = summary.flows.find((flow) => flow.to === 'USDT')!
    expect(buy.averagePrice).toBeCloseTo(150 / 148.14, 6)
  })

  it('recorta un detalle muy largo sin perder la marca de importacion', () => {
    const text = importDetail('x'.repeat(2000), 'a.csv')
    expect(text.length).toBeLessThanOrEqual(1000)
    expect(text.endsWith(' · Importado de a.csv')).toBe(true)
  })
})

describe('planilla generica', () => {
  it('lee la plantilla: tipo, monto, moneda, categoria y lo demas al detalle', () => {
    const parsed = parseImportTable(
      parseCsv('Fecha;Hora;Tipo;Monto;Moneda;Categoría;Descripción;Referencia;Notas\n05/12/2026;09:30;Gasto;25,50;USD;Comida;Almuerzo;A-1;con Ana'))
    expect(parsed.profile).toBe('generic')
    expect(parsed.rows[0]).toMatchObject({
      kind: 'expense',
      amount: 25.5,
      currency: 'USD',
      category: 'Comida',
      occurredOn: '2026-12-05',
      time: '09:30',
      detail: 'Almuerzo · Referencia: A-1 · Notas: con Ana',
    })
    const planned = plan(parsed)
    expect(planned[0]!.operation).toMatchObject({
      type: 'movement',
      params: { walletId: 'w-usd', type: 'expense', amount: 25.5, source: 'import', description: 'Almuerzo · Referencia: A-1 · Notas: con Ana · Importado de Planilla de movimientos, diciembre de 2026' },
    })
  })

  it('deduce el tipo por el signo o por columnas de cargo y abono', () => {
    const signed = parseImportTable(parseCsv('Fecha,Monto\n2026-12-01,-10\n2026-12-02,20'))
    expect(signed.rows.map((row) => row.kind)).toEqual(['expense', 'income'])
    const bank = parseImportTable(parseCsv('Fecha;Concepto;Cargo;Abono\n01/12/2026;Pago;100,00;\n02/12/2026;Sueldo;;500,00'))
    expect(bank.rows.map((row) => [row.kind, row.amount, row.category])).toEqual([
      ['expense', 100, 'Otros gastos'],
      ['income', 500, 'Otros ingresos'],
    ])
  })

  it('usa la billetera nombrada en el archivo si existe', () => {
    const parsed = parseImportTable(parseCsv('Fecha;Monto;Billetera\n2026-12-01;-10;bdv'))
    expect(currenciesInUse(parsed, WALLETS)).toEqual([])
    expect(plan(parsed)[0]!.operation).toMatchObject({ params: { walletId: 'w-ves' } })
  })

  it('un archivo sin columnas reconocibles explica que hace falta', () => {
    expect(() => parseImportTable(parseCsv('a,b\n1,2'))).toThrow(UnknownFormatError)
  })
})

describe('historial de transacciones de Binance', () => {
  const LEDGER_FILE = 'Binance-Historial-de-transacciones-202612230151(UTC--4)_x.xlsx'

  async function parseLedger(entries: Parameters<typeof ledgerRows>[0]) {
    const rows = await readTableFile(xlsxFile(ledgerRows(entries), LEDGER_FILE))
    return parseImportTable(rows)
  }

  it('un interes de Earn es un ingreso en USDT y guarda las demas columnas en el detalle', async () => {
    const parsed = await parseLedger([['2026-10-21 03:23:02', 'Simple Earn Flexible Interest', 'USDT', '0.00250961', 'Binance Earn']])
    expect(parsed.profile).toBe('binance_ledger')
    expect(parsed.rows[0]).toMatchObject({
      kind: 'income',
      amount: 0.00250961,
      currency: 'USDT',
      category: 'Otros ingresos',
      label: 'Interés de Simple Earn',
      occurredAt: '2026-10-21T07:23:02.000Z',
      detail: 'ID de usuario: 123 · Cuenta: Spot · Operación: Simple Earn Flexible Interest · Observación: Binance Earn',
      skipReason: null,
    })
  })

  it('pasar entre Spot y Earn se salta porque no cambia el saldo', async () => {
    const parsed = await parseLedger([
      ['2026-10-21 03:56:32', 'Simple Earn Flexible Subscription', 'USDT', '-0.00250961', 'Binance Earn'],
      ['2026-10-21 09:29:12', 'Simple Earn Flexible Redemption', 'USDT', '22.90724318', 'Binance Earn'],
    ])
    expect(parsed.rows.map((row) => row.skipReason)).toEqual([expect.stringMatching(/Movimiento interno/), expect.stringMatching(/Movimiento interno/)])
  })

  it('la orden P2P usa la huella del historial de ordenes: si ya se importo se salta como registrada', async () => {
    const parsed = await parseLedger([['2026-11-05 11:15:38', 'P2P Trading', 'USDT', '-11', '20000000000000000002']])
    const [row] = parsed.rows
    expect(importFingerprint(row!, parsed.profile)).toBe('p2p|20000000000000000002')
    const registered = plan(parsed, { registered: new Set([row!.id]) })[0]!
    expect(registered.skipReason).toBe('La orden ya estaba registrada en Berry (importada antes o desde una captura).')
    expect(registered.duplicate).toBe(true)
  })

  it('una venta P2P es una transferencia de USDT a la billetera de bolivares con el monto escrito a mano', async () => {
    const parsed = await parseLedger([['2026-11-05 11:15:38', 'P2P Trading', 'USDT', '-11', '20000000000000000002']])
    const [row] = parsed.rows
    expect(row).toMatchObject({ kind: 'transfer', p2pSide: 'sell', fromCurrency: 'USDT', toCurrency: null, amount: 11, label: 'Venta P2P de USDT' })

    const waiting = plan(parsed)[0]!
    expect(waiting.operation).toBeNull()
    expect(waiting.amountInput).toEqual({ currency: 'VEF', verb: 'llegaron', value: null })
    expect(waiting.skipReason).toMatch(/Falta cuánto llegaron en VEF/)

    const ready = plan(parsed, { manual: new Map([[row!.id, 10927.97]]) })[0]!
    expect(ready.operation).toEqual({
      type: 'transfer',
      params: expect.objectContaining({ fromWalletId: 'w-usdt', toWalletId: 'w-ves', amount: 11, convertedAmount: 10927.97 }),
    })
    expect((ready.operation!.params as { note: string }).note).toContain('Monto en VEF escrito al importar')
    expect(ready.flow).toEqual({ from: 'USDT', to: 'VEF', sent: 11, received: 10927.97, fee: 0 })
  })

  it('una compra P2P sale de la billetera configurada (Zinli por defecto) y llegan los USDT', async () => {
    const wallets = [...WALLETS, wallet('w-usd2', 'Wally', 'USD', 0)]
    const parsed = await parseLedger([['2026-11-06 13:16:20', 'P2P Trading', 'USDT', '148.14', '20000000000000000004']])
    const [row] = parsed.rows
    const [entry] = plan(parsed, { wallets, manual: new Map([[row!.id, 150]]) })
    expect(entry!.operation).toEqual({
      type: 'transfer',
      params: expect.objectContaining({ fromWalletId: 'w-usd', toWalletId: 'w-usdt', amount: 150, convertedAmount: 148.14 }),
    })
  })

  it('la configuracion P2P respeta lo guardado si la billetera sigue existiendo', () => {
    expect(defaultP2pWallets(WALLETS, { buyFrom: 'w-ves', sellTo: 'borrada' })).toEqual({ buyFrom: 'w-ves', sellTo: 'w-ves' })
  })

  it('una remesa P2P (dos filas a la misma hora) queda como su comision neta', async () => {
    const parsed = await parseLedger([
      ['2026-11-30 10:59:22', 'P2P - Remittance', 'USDT', '-7.50578545', 'P_REMESA00000001'],
      ['2026-11-30 10:59:22', 'P2P - Remittance', 'USDT', '7.00578545', 'P_REMESA00000002'],
    ])
    expect(parsed.rows).toHaveLength(1)
    expect(parsed.rows[0]).toMatchObject({ kind: 'expense', amount: 0.5, category: 'Comisión', label: 'Comisión de remesa P2P', line: 5 })
    expect(parsed.rows[0]!.detail).toContain('P_REMESA00000001')
    expect(parsed.rows[0]!.detail).toContain('Fila 6: 7.00578545 USDT')
  })

  it('Binance Pay y la tarjeta son ingresos y gastos; sin billetera en USDC la fila lo dice', async () => {
    const parsed = await parseLedger([
      ['2026-10-31 14:19:52', 'Transfer', 'USDT', '150', 'Binance Pay - P_PAGO0000000001'],
      ['2026-12-11 04:57:52', 'Card - Transaction', 'USDT', '-6.96905442', ''],
      ['2026-12-11 04:57:52', 'Card - Transaction', 'USDC', '-0.11000181', ''],
    ])
    expect(parsed.rows.map((row) => [row.label, row.kind, row.currency])).toEqual([
      ['Binance Pay recibido', 'income', 'USDT'],
      ['Pago con tarjeta Binance', 'expense', 'USDT'],
      ['Pago con tarjeta Binance', 'expense', 'USDC'],
    ])
    const planned = plan(parsed)
    expect(planned.map((entry) => entry.operation?.type ?? entry.skipReason)).toEqual([
      'movement',
      'movement',
      'Falta elegir la billetera para USDC.',
    ])
    // Dos pagos de tarjeta a la misma hora en monedas distintas no son el mismo movimiento.
    expect(importFingerprint(parsed.rows[1]!, parsed.profile)).not.toBe(importFingerprint(parsed.rows[2]!, parsed.profile))
  })

  it('una operacion desconocida se importa pero pide revision', async () => {
    const parsed = await parseLedger([['2026-12-01 10:00:00', 'Launchpool Something', 'USDT', '3', '']])
    const planned = plan(parsed)
    expect(planned[0]!.operation).not.toBeNull()
    expect(planned[0]!.notice).toMatch(/no reconocida: se registra como ingreso/)
    expect(summarizePlan(planned).notices).toBe(1)
  })

  it('reconoce el export en ingles (hora en UTC)', () => {
    const parsed = parseImportTable(
      parseCsv('User_ID,UTC_Time,Account,Operation,Coin,Change,Remark\n1,2026-12-01 10:00:00,Spot,Simple Earn Flexible Interest,USDT,0.5,'))
    expect(parsed.profile).toBe('binance_ledger')
    expect(parsed.rows[0]!.occurredAt).toBe('2026-12-01T10:00:00.000Z')
  })
})
