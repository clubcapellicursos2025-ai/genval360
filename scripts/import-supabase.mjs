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
const key = env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_SERVICE_KEY || env.VITE_SUPABASE_ANON_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY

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

async function merge(table, payload, keyCols) {
  const { data: existing, error } = await supabase.from(table).select('*').limit(100000)
  if (error) throw new Error(`read ${table}: ${error.message}`)

  const key = (r) => keyCols.map((c) => String(r[c] ?? '')).join('|')
  const byKey = new Map((existing || []).map((r) => [key(r), r]))

  const toUpsert = []
  let nuevos = 0
  let actualizados = 0
  let sinCambios = 0

  for (const row of payload) {
    const prev = byKey.get(key(row))
    if (!prev) {
      nuevos++
      toUpsert.push(row)
      continue
    }
    const changed = Object.keys(row).some((c) => String(prev[c] ?? '') !== String(row[c] ?? ''))
    if (changed) {
      actualizados++
      toUpsert.push(row)
    } else {
      sinCambios++
    }
  }

  for (let i = 0; i < toUpsert.length; i += BATCH) {
    const batch = toUpsert.slice(i, i + BATCH)
    const { error: upErr } = await supabase
      .from(table)
      .upsert(batch, { onConflict: keyCols })
    if (upErr) throw new Error(`upsert ${table}: ${upErr.message}`)
  }

  return { nuevos, actualizados, sinCambios, total: payload.length }
}

async function run() {
  const localidades = [...new Set(rows.map((r) => r.localidad).filter(Boolean))].map((n) => ({
    nombre: n,
    provincia: null,
    zona: null,
  }))
  const rLocal = await merge('genval_localidades', localidades, ['nombre'])
  console.log(`✔ localidades: ${rLocal.nuevos} nuevos, ${rLocal.actualizados} actualizados, ${rLocal.sinCambios} sin cambios`)

  const brands = [...new Set(rows.map((r) => r.brand))].map((code, i) => ({
    id: i + 1,
    code,
    name: brandNames[code] || code,
  }))
  const rBrands = await merge('genval_brands', brands, ['code'])
  console.log(`✔ brands: ${rBrands.nuevos} nuevos, ${rBrands.actualizados} actualizados, ${rBrands.sinCambios} sin cambios`)

  const vendors = [...new Set(rows.map((r) => r.vendor).filter((v) => v != null))].map((v) => ({
    id: v,
    nombre: `VEND ${v}`,
  }))
  const rVend = await merge('genval_vendedores', vendors, ['id'])
  console.log(`✔ vendedores: ${rVend.nuevos} nuevos, ${rVend.actualizados} actualizados, ${rVend.sinCambios} sin cambios`)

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
  const rCli = await merge('genval_clientes', clientes, ['id'])
  console.log(`✔ clientes: ${rCli.nuevos} nuevos, ${rCli.actualizados} actualizados, ${rCli.sinCambios} sin cambios`)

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
    ejercicio: (parsed.refDate || '').slice(0, 7).replace('-', '/') || null,
  }))
  const rCbt = await merge('genval_comprobantes', comprobantes, ['cliente_id', 'cbt', 'fecha'])
  console.log(`✔ comprobantes: ${rCbt.nuevos} nuevos, ${rCbt.actualizados} actualizados, ${rCbt.sinCambios} sin cambios`)

  console.log('\nImportación completada.')
}

run().catch((err) => {
  console.error('\nError en la importación:', err.message)
  process.exit(1)
})
