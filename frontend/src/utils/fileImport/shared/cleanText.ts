// Todo texto que sale de un archivo es hostil hasta que pasa por aqui: sin caracteres de control,
// invisibles ni de direccion (los que hacen que "fdp.exe" se lea "exe.pdf") y con tope de largo.
const HIDDEN = /[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u180e\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff\ufff9-\ufffb]/g

export const MAX_CELL_LENGTH = 500

export function cleanText(value: string, max = MAX_CELL_LENGTH): string {
  return value.slice(0, max * 2).replace(/[\t\n\r]/g, ' ').replace(HIDDEN, '').slice(0, max).trim()
}

// El nombre del archivo solo se muestra: nunca decide nada, ni se envia ni se guarda.
export function displayFileName(name: string): string {
  const clean = cleanText(name, 200)
  return clean.length > 60 ? `${clean.slice(0, 45)}…${clean.slice(-12)}` : clean || 'archivo'
}
