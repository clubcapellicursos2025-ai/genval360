import { readFileSync } from 'node:fs'
import { parseGenvalText } from '../src/lib/genval/parser.js'

const file = process.argv[2]
if (!file) {
  console.error('Uso: node scripts/parse-file.mjs <archivo.GENVAL|TXT> [refDate=YYYY-MM-DD]')
  process.exit(1)
}

const text = readFileSync(file, 'utf8')
const result = parseGenvalText(text)

console.log(JSON.stringify(
  {
    archivo: file,
    registros: result.rows.length,
    totalProcesadas: result.total,
    omitidas: result.skipped,
    marcas: result.brandsFound,
    vendedores: result.vendorsFound,
    cabeceras: result.headersDetected,
    logs: result.logs.filter((l) => l.level === 'warn').slice(0, 20),
  },
  null,
  2
))
