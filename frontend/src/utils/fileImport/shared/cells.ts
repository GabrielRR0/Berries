import { normalizeForMatch } from '../../screenshotScan/textLines'

// Utilidades para leer celdas de una planilla: encabezados, numeros, fechas y monedas.

export function normalizeHeader(text: string): string {
  return normalizeForMatch(text).replace(/[^a-z0-9]+/g, ' ').trim()
}

// Indice de la primera columna cuyo encabezado normalizado esta en `aliases`; -1 si no hay.
export function findColumn(headers: string[], aliases: readonly string[]): number {
  return headers.findIndex((header) => aliases.includes(header))
}

// Codigo de moneda de Berry: Binance y los bancos dicen VES, Berry usa VEF para el bolivar.
export function berryCurrency(raw: string | null | undefined): string | null {
  const code = (raw ?? '').trim().toUpperCase()
  if (code === '') return null
  if (code === 'VES' || code === 'VEF' || code === 'BS' || code === 'BS.') return 'VEF'
  return /^[A-Z]{3,5}$/.test(code) ? code : null
}

// Numero con punto decimal (como lo exporta Binance). null si no es un numero.
export function parsePlainNumber(raw: string): number | null {
  const text = raw.trim()
  if (text === '' || !/^-?\d+(\.\d+)?$/.test(text)) return null
  const value = Number(text)
  return Number.isFinite(value) ? value : null
}

// Numero escrito a mano o exportado por un banco: "1.234,56", "1,234.56", "-50", "$ 20.000",
// "(15,00)". Con un solo separador seguido de exactamente 3 digitos en grupos se toma como
// separador de miles ("20.000" = veinte mil), igual que en los bancos venezolanos.
export function parseLooseNumber(raw: string): number | null {
  let text = raw.trim()
  if (text === '') return null
  let negative = false
  if (/^\(.*\)$/.test(text)) {
    negative = true
    text = text.slice(1, -1)
  }
  text = text.replace(/[^\d.,-]/g, '')
  if (text.startsWith('-')) {
    negative = !negative
    text = text.slice(1)
  }
  if (!/^\d[\d.,]*$/.test(text)) return null

  const lastDot = text.lastIndexOf('.')
  const lastComma = text.lastIndexOf(',')
  let normalized: string
  if (lastDot !== -1 && lastComma !== -1) {
    const decimal = lastDot > lastComma ? '.' : ','
    const thousands = decimal === '.' ? ',' : '.'
    normalized = text.split(thousands).join('').replace(decimal, '.')
  } else {
    const separator = lastDot !== -1 ? '.' : lastComma !== -1 ? ',' : null
    if (separator === null) normalized = text
    else if (new RegExp(`^\\d{1,3}(\\${separator}\\d{3})+$`).test(text)) normalized = text.split(separator).join('')
    else if (text.split(separator).length > 2) return null
    else normalized = text.replace(separator, '.')
  }
  const value = Number(normalized)
  if (!Number.isFinite(value)) return null
  return negative ? -value : value
}

export interface CellDate {
  // YYYY-MM-DD
  date: string
  // HH:mm o null si la celda no trae hora.
  time: string | null
  seconds: number
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function validDate(year: number, month: number, day: number): boolean {
  const date = new Date(year, month - 1, day)
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
}

// Fecha de una celda: "2026-11-05 10:54:27", "05/11/2026", "05-11-26 14:30", o el numero de
// serie de Excel (45966.45). Dia antes que mes, como se escribe en espanol.
export function parseDateCell(raw: string): CellDate | null {
  const text = raw.trim()
  if (text === '') return null

  const serial = /^\d{5}(\.\d+)?$/.test(text) ? Number(text) : null
  if (serial !== null && serial > 20000 && serial < 80000) {
    // Excel cuenta dias desde 1899-12-30; la parte decimal es la hora del dia.
    const totalSeconds = Math.round((serial - 25569) * 86400)
    const date = new Date(totalSeconds * 1000)
    const hasTime = serial % 1 !== 0
    return {
      date: `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`,
      time: hasTime ? `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}` : null,
      seconds: hasTime ? date.getUTCSeconds() : 0,
    }
  }

  const iso = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/)
  const local = text.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?!\d)(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/)
  let year: number, month: number, day: number
  let timeParts: (string | undefined)[]
  if (iso) {
    ;[year, month, day] = [Number(iso[1]), Number(iso[2]), Number(iso[3])]
    timeParts = [iso[4], iso[5], iso[6]]
  } else if (local) {
    const rawYear = Number(local[3])
    ;[year, month, day] = [rawYear < 100 ? 2000 + rawYear : rawYear, Number(local[2]), Number(local[1])]
    timeParts = [local[4], local[5], local[6]]
  } else return null

  if (!validDate(year, month, day)) return null
  const hours = timeParts[0] !== undefined ? Number(timeParts[0]) : null
  const minutes = timeParts[1] !== undefined ? Number(timeParts[1]) : null
  if (hours !== null && (hours > 23 || minutes! > 59)) return null
  return {
    date: `${year}-${pad(month)}-${pad(day)}`,
    time: hours !== null ? `${pad(hours)}:${pad(minutes!)}` : null,
    seconds: timeParts[2] !== undefined ? Number(timeParts[2]) : 0,
  }
}

// Instante ISO de una fecha leida. Con `utcOffsetHours` (el archivo dice en que zona horaria
// esta, como el de Binance) se respeta esa zona; si no, se toma como hora local. Sin hora se
// usa el mediodia: la fecha no cambia al verla desde otra zona horaria.
export function cellDateToIso(value: CellDate, utcOffsetHours: number | null): string {
  const [year, month, day] = value.date.split('-').map(Number) as [number, number, number]
  const [hours, minutes] = value.time ? (value.time.split(':').map(Number) as [number, number]) : [12, 0]
  if (utcOffsetHours === null) return new Date(year, month - 1, day, hours, minutes, value.seconds).toISOString()
  return new Date(Date.UTC(year, month - 1, day, hours - utcOffsetHours, minutes, value.seconds)).toISOString()
}

// Zona horaria escrita en el archivo o en su nombre: Binance pone "(UTC--4)" (= UTC-4),
// otros "UTC+8" o "UTC-03:00". null si no aparece.
export function findUtcOffset(texts: string[]): number | null {
  for (const text of texts) {
    const match = text.match(/UTC\s*([+-]?)\s*([+-]?)(\d{1,2})(?::?(\d{2}))?/i)
    if (!match) continue
    const sign = match[2] || match[1] || '+'
    const hours = Number(match[3]) + (match[4] ? Number(match[4]) / 60 : 0)
    if (hours > 14) continue
    return sign === '-' ? -hours : hours
  }
  return null
}

// "Encabezado: valor" de cada celda con datos, en el orden del archivo.
export function describeColumns(headers: string[], cells: string[], skip: ReadonlySet<number>): string[] {
  const parts: string[] = []
  headers.forEach((header, index) => {
    const value = (cells[index] ?? '').trim()
    if (skip.has(index) || value === '' || header.trim() === '') return
    parts.push(`${header.trim()}: ${value}`)
  })
  return parts
}
