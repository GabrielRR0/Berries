// ENTRADA de los bancos: recibe lo ya leido y devuelve movimientos.
// pdf/ interpreta el texto de un PDF; spreadsheet/ las filas de una planilla.

// ---------- Lo que se usa desde fuera ----------
export { parseImportPdf } from './pdf'
export { UnknownFormatError } from './shared/errors'
export { downloadImportTemplate, parseImportTable } from './spreadsheet'
