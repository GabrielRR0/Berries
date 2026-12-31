import { vi } from 'vitest'
import { TableTooLargeError } from '../utils/fileImport/shared/limits'
import { extractTable } from '../utils/fileImport/reading/sandbox/page/host/table'
import type { SandboxRequest } from '../utils/fileImport/reading/sandbox/shared/protocol'
import { ZipError } from '../utils/fileImport/reading/shared/errors'

vi.mock('../utils/fileImport/reading/sandbox/client', () => ({
  runInSandbox: async ({ kind, bytes }: SandboxRequest) => {
    try {
      if (kind === 'pdf') return { ok: false, message: 'Sin lector de PDF en las pruebas.' }
      return { ok: true, data: { kind: 'table', rows: await extractTable(kind, bytes) } }
    } catch (error) {
      const known = error instanceof ZipError || error instanceof TableTooLargeError
      return { ok: false, message: known ? error.message : 'No se pudo leer el archivo.' }
    }
  },
}))
