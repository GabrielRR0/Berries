import { GENERIC_TEMPLATE_CSV } from './profiles/genericMovements'

// Descarga la plantilla CSV de movimientos (con BOM para que Excel respete los acentos).
export function downloadImportTemplate() {
  const blob = new Blob([`\uFEFF${GENERIC_TEMPLATE_CSV}\r\n`], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'plantilla-movimientos-berry.csv'
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
