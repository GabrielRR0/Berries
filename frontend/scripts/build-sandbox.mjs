// Arma public/import-sandbox.html: una sola pagina con todo el lector adentro, para que no tenga
// que pedir nada a la red. Su CSP solo permite ese script (por su huella) y ninguna conexion.
import { createHash } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const root = fileURLToPath(new URL('..', import.meta.url))

async function bundle(entry, plugins = []) {
  const result = await build({
    root,
    configFile: false,
    publicDir: false,
    logLevel: 'warn',
    plugins,
    define: { 'process.env.NODE_ENV': '"production"' },
    build: {
      write: false,
      target: 'es2022',
      modulePreload: false,
      lib: { entry: `${root}${entry}`, formats: ['iife'], name: 'BerryImport' },
      rollupOptions: { output: { codeSplitting: false } },
    },
  })
  const [output] = Array.isArray(result) ? result : [result]
  return output.output.find((chunk) => chunk.type === 'chunk').code
}

const worker = await bundle('src/utils/fileImport/reading/sandbox/page/worker/index.ts')
const host = await bundle('src/utils/fileImport/reading/sandbox/page/host/index.ts', [
  {
    name: 'import-worker',
    resolveId: (id) => (id === 'virtual:import-worker' ? '\0import-worker' : null),
    load: (id) => (id === '\0import-worker' ? `export default ${JSON.stringify(worker)}` : null),
  },
])

// Dentro de <script> no puede aparecer "</script" ni "<!--".
const script = host.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--')
const hash = createHash('sha256').update(script).digest('base64')
const csp = `default-src 'none'; script-src 'sha256-${hash}' blob:; worker-src blob:; child-src blob:; base-uri 'none'; form-action 'none'`

await mkdir(`${root}public`, { recursive: true })
await writeFile(
  `${root}public/import-sandbox.html`,
  `<!doctype html>\n<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${csp}">\n<title>Lector aislado</title>\n<script>${script}</script>\n`,
)
console.log(`import-sandbox.html: ${Math.round(script.length / 1024)} KB`)
