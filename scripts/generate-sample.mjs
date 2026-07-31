import { writeFileSync, mkdirSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { generateSampleFile, generateDemoDataset } from '../src/lib/genval/sample.js'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const targets = [resolve(root, 'data', 'GENVAL_202607.TXT'), resolve(root, 'public', 'samples', 'GENVAL_202607.TXT')]

for (const t of targets) {
  mkdirSync(dirname(t), { recursive: true })
  const text = generateSampleFile({ seed: 20260723, clientCount: 380, refDate: '2026-07-23' })
  writeFileSync(t, `${text}\n`, 'utf8')
  console.log(`✔ Escribió ${t} (${text.split('\n').length} líneas)`)
}

const demo = generateDemoDataset({ seed: 20260723, clientCount: 380, refDate: '2026-07-23' })
console.log(`\nResumen del archivo de muestra:`)
console.log(`  Registros parseados : ${demo.rows.length}`)
console.log(`  Marcas detectadas   : ${demo.brandsFound.join(', ')}`)
console.log(`  Vendedores          : ${demo.vendorsFound.length} (VEND ${demo.vendorsFound[0]}..VEND ${demo.vendorsFound[demo.vendorsFound.length - 1]})`)
console.log(`  Cabeceras detectadas: ${demo.headersDetected}`)
