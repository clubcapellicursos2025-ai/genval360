import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { createClient } from '@supabase/supabase-js'
import { parseGenvalText } from '../src/lib/genval/parser.js'

function loadEnv() {
  const file = resolve(process.cwd(), '.env')
  const env = {}
  if (existsSync(file)) {
    for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
      if (m) env[m[1]] = m[2].replace(/^['"]|['"]$/g, '')
    }
  }
  return { ...env, ...process.env }
}

const env = loadEnv()
const url = env.SUPABASE_URL || env.VITE_SUPABASE_URL
const key = env.SUPABASE_SERVICE_ROLE_KEY || env.VITE_SUPABASE_ANON_KEY

const file = process.argv[2]
if (!file) {
  console.error('Uso: node scripts/import-supabase.mjs <archivo.GENVAL|TXT>')
  process.exit(1)
}
if (!url || !key) {
  console.error('Faltan SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en .env')
  process.exit(1)
}

const supabase = createClient(url, key, { auth: { persistSession: false } })

const parsed = parseGenvalText(readFileSync(file, 'utf8'))
const { rows } = parsed
console.log(`Parseo OK: ${rows.length} registros, marcas=${parsed.brandsFound.join(',')}`)

const brandNames = {
  KEYNORT: 'Keynort',
  WELLA: 'Wella',
  "L'OREAL": "L'Oréal",
  LOREAL: "L'Oréal",
  FULLSTO: 'Fullsto',
  FARMAVI: 'Farmavi',
  SOW: 'SOW',
}

const BATCH = 400
async function upsert(table, payload, conflictCols) {
  let inserted = 0
  for (let i = 0; i < payload.length; i += BATCH) {
    const batch = payload.slice(i, i + BATCH)
    const { error } = await supabase
      .from(table)
      .upsert(batch, { onConflict: conflictCols })
    if (error) throw new Error(`upsert ${table}: ${error.message}`)
    inserted += batch.length
  }
  return inserted
}

async function run() {
  const localidades = [...new Set(rows.map((r) => r.localidad).filter(Boolean))].map((n) => ({
    nombre: n,
    provincia: null,
    zona: null,
  }))
  await upsert('localidades', localidades, 'nombre')
  console.log(`✔ localidades: ${localidades.length}`)

  const brands = [...new Set(rows.map((r) => r.brand))].map((code, i) => ({
    id: i + 1,
    code,
    name: brandNames[code] || code,
  }))
  await upsert('brands', brands, 'code')
  console.log(`✔ brands: ${brands.length}`)

  const vendors = [...new Set(rows.map((r) => r.vendor).filter((v) => v != null))].map((v) => ({
    id: v,
    nombre: `VEND ${v}`,
  }))
  await upsert('vendedores', vendors, 'id')
  console.log(`✔ vendedores: ${vendors.length}`)

  const clientes = []
  const seen = new Set()
  for (const r of rows) {
    if (seen.has(r.nro)) continue
    seen.add(r.nro)
    clientes.push({
      id: r.nro,
      nombre: r.cliente,
      localidad: r.localidad,
      domicilio: r.domicilio,
      vendedor_id: r.vendor,
    })
  }
  await upsert('clientes', clientes, 'id')
  console.log(`✔ clientes: ${clientes.length}`)

  const comprobantes = rows.map((r) => ({
    cliente_id: r.nro,
    brand_id: brands.find((b) => b.code === r.brand)?.id ?? null,
    vendedor_id: r.vendor,
    cbt: r.cbt,
    fecha: r.fecha,
    vecmto: r.vecmto,
    importe: r.importe,
    pagos: r.pagos,
    saldo: r.saldo,
    mora: r.mora,
    fp: r.fp,
    ultpag: r.ultpag,
    creditor: r.creditor,
    ejercicio: '2025/07',
  }))
  await upsert('comprobantes', comprobantes, ['cliente_id', 'cbt', 'fecha'])
  console.log(`✔ comprobantes: ${comprobantes.length}`)

  console.log('\nImportación completada.')
}

run().catch((err) => {
  console.error('\nError en la importación:', err.message)
  process.exit(1)
})
