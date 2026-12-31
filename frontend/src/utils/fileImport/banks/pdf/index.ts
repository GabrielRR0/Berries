// ENTRADA de los PDF: que banco es. Para agregar otro: su carpeta aqui y una linea en PROFILES.
// Empieza en parseImportPdf: arma las lineas -> busca el banco que las reconoce -> lo interpreta.

// ---------- Importaciones ----------
import type { ParsedImport, PdfItem } from '../../shared/types'
import { isBdvStatement, parseBdvStatement } from './bdv'
import { toLines } from './shared/layout'
import type { Line } from './shared/layout'
import { isZinliStatement, parseZinliStatement } from './zinli'
import { UnknownFormatError } from '../shared/errors'

// ---------- Interfaces y tipos ----------
interface PdfProfile {
  matches: (lines: Line[]) => boolean
  parse: (items: PdfItem[]) => ParsedImport
}

// ---------- Constantes ----------
const PROFILES: PdfProfile[] = [
  { matches: isBdvStatement, parse: parseBdvStatement },
  { matches: isZinliStatement, parse: parseZinliStatement },
]

const UNKNOWN_BANK =
  'Todavía no entiendo los PDF de este banco. Por ahora se leen los del Banco de Venezuela y Zinli; de otros bancos sube el Excel o CSV.'

// ---------- Funciones ----------
export function parseImportPdf(items: PdfItem[]): ParsedImport {
  const lines = toLines(items)
  const profile = PROFILES.find((candidate) => candidate.matches(lines))
  if (!profile) throw new UnknownFormatError(UNKNOWN_BANK)
  return profile.parse(items)
}
