// Errores con mensaje escrito por Berry y el tipo de archivo aceptado.

// ---------- Interfaces y tipos ----------
export type ImportFileKind = 'pdf' | 'xlsx' | 'csv'

export class ImportFileError extends Error {}

export class ZipError extends Error {}
