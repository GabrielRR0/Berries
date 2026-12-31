// ENTRADA del lector aislado.
// Empieza en readIsolated: client abre el iframe -> page/ y extract/ leen DENTRO de el ->
// validate revisa la respuesta, que se trata como hostil.

// ---------- Importaciones ----------
import { runInSandbox } from './client'
import type { Extracted, SandboxRequest } from './shared/protocol'
import { validateReply } from './validate'

// ---------- Funciones ----------
export async function readIsolated(request: SandboxRequest): Promise<Extracted> {
  return validateReply(await runInSandbox(request))
}

// ---------- Lo que se usa desde fuera ----------
export type { Extracted } from './shared/protocol'
export type { PdfItem } from '../../shared/types'
