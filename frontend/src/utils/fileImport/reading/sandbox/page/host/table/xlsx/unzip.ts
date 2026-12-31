// Lector minimo de ZIP (un .xlsx es un ZIP con XML adentro). Usa DecompressionStream del
// navegador en vez de agregar una dependencia. Solo lee las entradas pedidas y corta si una
// pesa demasiado descomprimida (un archivo malicioso pequeno puede inflarse a gigas).

import { ZipError } from '../../../../../shared/errors'

const END_OF_CENTRAL_DIR = 0x06054b50
const CENTRAL_DIR_ENTRY = 0x02014b50
const LOCAL_FILE_HEADER = 0x04034b50
const MAX_ENTRY_BYTES = 30 * 1024 * 1024
// Entre todas las entradas leidas: varias entradas de 30 MB tambien agotan la memoria.
const MAX_TOTAL_BYTES = 40 * 1024 * 1024


interface CentralEntry {
  name: string
  method: number
  compressedSize: number
  localOffset: number
}

function findEndOfCentralDir(view: DataView): number {
  // El registro final mide 22 bytes mas un comentario de hasta 65535.
  const min = Math.max(0, view.byteLength - 22 - 0xffff)
  for (let offset = view.byteLength - 22; offset >= min; offset -= 1) {
    if (view.getUint32(offset, true) === END_OF_CENTRAL_DIR) return offset
  }
  throw new ZipError('El archivo no es un .xlsx válido.')
}

function centralEntries(bytes: Uint8Array): CentralEntry[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const end = findEndOfCentralDir(view)
  const count = view.getUint16(end + 10, true)
  let offset = view.getUint32(end + 16, true)
  const decoder = new TextDecoder()
  const entries: CentralEntry[] = []
  for (let index = 0; index < count; index += 1) {
    if (offset + 46 > bytes.byteLength || view.getUint32(offset, true) !== CENTRAL_DIR_ENTRY) {
      throw new ZipError('El archivo .xlsx está dañado.')
    }
    const nameLength = view.getUint16(offset + 28, true)
    const extraLength = view.getUint16(offset + 30, true)
    const commentLength = view.getUint16(offset + 32, true)
    entries.push({
      method: view.getUint16(offset + 10, true),
      compressedSize: view.getUint32(offset + 20, true),
      localOffset: view.getUint32(offset + 42, true),
      name: decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLength)),
    })
    offset += 46 + nameLength + extraLength + commentLength
  }
  return entries
}

async function inflateRaw(data: Uint8Array, limit: number): Promise<Uint8Array> {
  const source = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(data)
      controller.close()
    },
  })
  const stream = source.pipeThrough(new DecompressionStream('deflate-raw') as unknown as TransformStream<Uint8Array, Uint8Array>)
  const reader = stream.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > limit) {
      await reader.cancel()
      throw new ZipError('El archivo es demasiado grande para importarlo.')
    }
    chunks.push(value)
  }
  const out = new Uint8Array(total)
  let position = 0
  for (const chunk of chunks) {
    out.set(chunk, position)
    position += chunk.byteLength
  }
  return out
}

// Devuelve el contenido de las entradas cuyo nombre acepta `wanted`.
export async function readZipEntries(bytes: Uint8Array, wanted: (name: string) => boolean): Promise<Map<string, Uint8Array>> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const result = new Map<string, Uint8Array>()
  let used = 0
  for (const entry of centralEntries(bytes)) {
    if (!wanted(entry.name)) continue
    const local = entry.localOffset
    if (local + 30 > bytes.byteLength || view.getUint32(local, true) !== LOCAL_FILE_HEADER) {
      throw new ZipError('El archivo .xlsx está dañado.')
    }
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true)
    const data = bytes.subarray(start, start + entry.compressedSize)
    if (entry.method === 0) {
      if (data.byteLength > Math.min(MAX_ENTRY_BYTES, MAX_TOTAL_BYTES - used)) {
        throw new ZipError('El archivo es demasiado grande para importarlo.')
      }
      used += data.byteLength
      result.set(entry.name, data)
    } else if (entry.method === 8) {
      const inflated = await inflateRaw(data, Math.min(MAX_ENTRY_BYTES, MAX_TOTAL_BYTES - used))
      used += inflated.byteLength
      result.set(entry.name, inflated)
    } else {
      throw new ZipError('El archivo .xlsx usa una compresión no soportada.')
    }
  }
  return result
}
