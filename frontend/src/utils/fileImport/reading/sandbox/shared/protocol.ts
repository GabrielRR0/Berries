// Lo unico que viaja entre la pagina y el lector aislado.
import type { PdfItem } from '../../../shared/types'
import type { ImportFileKind } from '../../shared/errors'

export const SANDBOX_URL = '/import-sandbox.html'
export const SANDBOX_TIMEOUT_MS = 20_000
export const MAX_PDF_PAGES = 60
export const MAX_PDF_ITEMS = 40_000
export const MAX_PDF_TEXT = 1_500_000

export type Extracted = { kind: 'table'; rows: string[][] } | { kind: 'pdf'; items: PdfItem[] }

export interface SandboxRequest {
  kind: ImportFileKind
  bytes: Uint8Array
}

export type SandboxReply = { ok: true; data: Extracted } | { ok: false; message: string }
