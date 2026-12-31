// ENTRADA de un archivo en la pantalla: leerlo en el dispositivo y enviar sus filas a la
// bandeja. Aqui no se registra ningun movimiento.
//
// Recorrido: openImportFile -> huellas -> buildTrayRows -> sendBatch (useImportTray sigue).

// ---------- Importaciones ----------
import { ref } from 'vue'
import type { Tray, TrayRowInput } from '../../../services/imports/interfaces/imports.interface'
import { sendRows } from '../../../services/imports/sendRows'
import { useOfflineQueueStore } from '../../../stores/offlineQueue.store'
import { useWalletsStore } from '../../../stores/wallets.store'
import { displayFileName, openImportFile, UnknownFormatError } from '../../../utils/fileImport'
import type { ParsedImport } from '../../../utils/fileImport'
import { buildTrayRows } from '../../../utils/fileImport/tray'
import { saveOutbox } from '../../../utils/importOutbox'
import { isConnectivityFailure } from '../../../utils/network/isConnectivityFailure'
import { useToast } from '../../toast/useToast'
import type { StatementEnd } from '../useBalanceCheck'
import { hashRows } from './fingerprints'
import { useImportSettings } from './settings'

// ---------- Interfaces y tipos ----------
export interface SentFile {
  profile: ParsedImport['profile']
  added: number
  alreadyKnown: number
  // Lo que no cuadra con los saldos y totales que declara el banco.
  problems: string[]
  tray: Tray
  // Con que saldo termina el estado de cuenta, si lo declara.
  statement: StatementEnd | null
}

// ---------- Constantes ----------
// El lector aislado se descarga por cada archivo: sin red no se puede abrir ninguno.
const OFFLINE = 'Estás sin conexión y no puedo abrir el archivo. Inténtalo cuando vuelva la señal.'

// ---------- Funciones ----------
// Envia; si no hay conexion, las filas quedan en la cola y devuelve null.
function statementEnd(parsed: ParsedImport, choice: Record<string, string>): StatementEnd | null {
  const balance = parsed.check?.ok ? parsed.check.closing : null
  const walletId = choice[parsed.rows[0]?.currency ?? '']
  const until = parsed.rows.flatMap((row) => row.occurredOn ?? []).sort().at(-1)
  return balance !== null && balance !== undefined && walletId && until ? { walletId, balance, until } : null
}

async function sendOrQueue(
  parsed: ParsedImport,
  rows: TrayRowInput[],
  fileName: string,
  statement: StatementEnd | null,
): Promise<SentFile | null> {
  try {
    const result = await sendRows(parsed.profile, rows)
    const problems = parsed.check && !parsed.check.ok ? parsed.check.problems : []
    return { ...result, profile: parsed.profile, problems, statement }
  } catch (err) {
    if (!isConnectivityFailure(err)) throw err
    const outboxKey = await saveOutbox(rows)
    if (!outboxKey) throw new Error('No hay conexión y no pude guardar el archivo aquí. Súbelo cuando vuelva.')
    useOfflineQueueStore().enqueue({
      kind: 'importBatch',
      payload: { source: parsed.profile, outboxKey },
      snapshot: { fileName, count: rows.length },
    })
    return null
  }
}

export function useFileImport() {
  const walletsStore = useWalletsStore()
  const { showToast } = useToast()
  const settings = useImportSettings()
  const reading = ref(false)
  const fileName = ref('')
  // El ultimo archivo no es de un banco conocido (la pantalla ofrece pedirlo).
  const unknownBank = ref(false)

  async function readAndSend(file: File): Promise<SentFile | null> {
    const parsed = await openImportFile(file)
    await walletsStore.fetchWallets()
    const choice = settings.choiceFor(parsed)
    const rows = buildTrayRows({
      parsed,
      wallets: settings.wallets.value,
      choice,
      p2pWallets: settings.p2pWallets.value,
      keys: await hashRows(parsed),
    })
    if (rows.length === 0) throw new Error('El archivo no trae movimientos que se puedan guardar.')
    return sendOrQueue(parsed, rows, fileName.value, statementEnd(parsed, choice))
  }

  // null = no llego a la bandeja (ya se aviso).
  async function loadFile(file: File): Promise<SentFile | null> {
    if (reading.value) return null
    if (navigator.onLine === false) {
      showToast(OFFLINE, 'error')
      return null
    }
    reading.value = true
    unknownBank.value = false
    fileName.value = displayFileName(file.name)
    try {
      return await readAndSend(file)
    } catch (err) {
      if (err instanceof UnknownFormatError) {
        unknownBank.value = true
        return null
      }
      showToast(err instanceof Error && err.message ? err.message : 'No se pudo leer el archivo.', 'error')
      return null
    } finally {
      reading.value = false
    }
  }

  return { reading, fileName, unknownBank, loadFile, ...settings }
}
