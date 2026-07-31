import { AGING_BUCKETS, CRITICAL_BUCKET_KEYS, RISK_SEGMENTS } from './schema.js'
import { bucketOf, moraOfRow, classifyRisk } from './age.js'

export const emptyBuckets = () =>
  Object.fromEntries(AGING_BUCKETS.map((b) => [b.key, 0]))

export function bucketize(rows, refDate) {
  const buckets = emptyBuckets()
  let acreedor = 0
  for (const row of rows) {
    if (row.saldo <= 0) {
      acreedor += -row.saldo
      continue
    }
    const mora = moraOfRow(row, refDate)
    buckets[bucketOf(mora)] += row.saldo
  }
  return { buckets, acreedor }
}

/**
 * Full portfolio computation. Invariants enforced:
 *  - netoReal = totalBruto - acreedor
 *  - sum(buckets) + acreedor === totalBruto
 *  - morosidad crítica usa exactamente {91/120, 120/150, +150}
 */
export function computePortfolio(rows, refDate) {
  const { buckets, acreedor } = bucketize(rows, refDate)
  const totalBruto = Object.values(buckets).reduce((a, b) => a + b, 0) + acreedor
  const netoReal = totalBruto - acreedor

  const critico = CRITICAL_BUCKET_KEYS.reduce((a, k) => a + (buckets[k] || 0), 0)
  const morosidadCriticaPct = totalBruto > 0 ? (critico / totalBruto) * 100 : 0

  const rowsPos = rows.filter((r) => r.saldo > 0)
  const pesoMora = rowsPos.reduce((acc, r) => acc + r.saldo * moraOfRow(r, refDate), 0)
  const saldoPosTotal = rowsPos.reduce((acc, r) => acc + r.saldo, 0)
  const ticketPromedio = saldoPosTotal > 0 ? pesoMora / saldoPosTotal : 0

  return {
    totalBruto,
    netoReal,
    acreedor,
    buckets,
    morosidadCriticaPct,
    ticketPromedio,
    cuentas: new Set(rows.map((r) => r.refKey.split('|')[0] || r.cliente)).size,
    totalComprobantes: rows.length,
  }
}

export function byBrand(rows, refDate) {
  const map = new Map()
  for (const row of rows) {
    if (!map.has(row.brand)) {
      map.set(row.brand, { brand: row.brand, comprobantes: 0, bruto: 0, neto: 0, acreedor: 0, buckets: emptyBuckets() })
    }
    const g = map.get(row.brand)
    g.comprobantes += 1
    if (row.saldo > 0) {
      g.bruto += row.saldo
      g.buckets[bucketOf(moraOfRow(row, refDate))] += row.saldo
    } else {
      g.acreedor += -row.saldo
    }
  }
  const list = [...map.values()]
  for (const g of list) g.neto = g.bruto - g.acreedor
  return list.sort((a, b) => b.bruto - a.bruto)
}

export function byLocalidad(rows, refDate) {
  const map = new Map()
  for (const row of rows) {
    if (!map.has(row.localidad)) {
      map.set(row.localidad, { localidad: row.localidad, bruto: 0, acreedor: 0, neto: 0, cuentas: new Set() })
    }
    const g = map.get(row.localidad)
    if (row.saldo > 0) g.bruto += row.saldo
    else g.acreedor += -row.saldo
    g.cuentas.add(row.nro || row.cliente)
  }
  const list = [...map.values()]
  for (const g of list) {
    g.neto = g.bruto - g.acreedor
    g.cuentas = g.cuentas.size
  }
  return list.sort((a, b) => b.bruto - a.bruto)
}

export function topDeudores(rows, refDate, { limit = 100, minSaldo = 0 } = {}) {
  const map = new Map()
  for (const row of rows) {
    const key = row.nro || row.cliente
    if (!map.has(key)) {
      map.set(key, {
        nro: key,
        cliente: row.cliente,
        localidad: row.localidad,
        vendor: row.vendor,
        bruto: 0,
        acreedor: 0,
        saldo: 0,
        moraMax: 0,
        comprobantes: 0,
        brands: new Set(),
        creditor: false,
      })
    }
    const g = map.get(key)
    g.comprobantes += 1
    g.brands.add(row.brand)
    if (row.saldo > 0) {
      g.bruto += row.saldo
      g.moraMax = Math.max(g.moraMax, moraOfRow(row, refDate))
    } else {
      g.acreedor += -row.saldo
    }
    if (row.creditor) g.creditor = true
  }
  const list = [...map.values()]
  for (const g of list) {
    g.saldo = g.bruto - g.acreedor
    g.brands = [...g.brands]
  }
  return list
    .filter((g) => g.bruto >= minSaldo)
    .sort((a, b) => b.saldo - a.saldo)
    .slice(0, limit)
}

export function riskSegments(rows, refDate) {
  const map = new Map()
  for (const row of rows) {
    const key = row.nro || row.cliente
    if (!map.has(key)) {
      map.set(key, {
        nro: key,
        cliente: row.cliente,
        localidad: row.localidad,
        vendor: row.vendor,
        bruto: 0,
        acreedor: 0,
        moraMax: 0,
        ultpag: row.ultpag,
        creditor: false,
      })
    }
    const g = map.get(key)
    if (row.saldo > 0) {
      g.bruto += row.saldo
      g.moraMax = Math.max(g.moraMax, moraOfRow(row, refDate))
    } else {
      g.acreedor += -row.saldo
    }
    if (row.ultpag && (!g.ultpag || row.ultpag > g.ultpag)) g.ultpag = row.ultpag
    if (row.creditor) g.creditor = true
  }
  const seg = Object.fromEntries(RISK_SEGMENTS.map((s) => [s.key, { key: s.key, bruto: 0, cuentas: 0 }]))
  for (const g of map.values()) {
    const risk = classifyRisk({ mora: g.moraMax, creditor: g.creditor, ultpag: g.ultpag, refDate })
    seg[risk].bruto += g.bruto
    seg[risk].cuentas += 1
  }
  return Object.values(seg).sort((a, b) => b.bruto - a.bruto)
}

export function cuentasAcreedoras(rows, refDate) {
  return topDeudores(rows, refDate, { limit: Number.MAX_SAFE_INTEGER })
    .filter((g) => g.saldo < 0)
    .sort((a, b) => a.saldo - b.saldo)
    .slice(0, 100)
}

export function monthlyTrend(rows, refDate) {
  const months = new Map()
  const monthKey = (iso) => (iso ? iso.slice(0, 7) : null)
  const add = (map, key, field, value) => {
    if (!key) return
    if (!map.has(key)) map.set(key, { key, emisiones: 0, recuperos: 0, saldo: 0 })
    const m = map.get(key)
    m[field] += value
  }
  for (const r of rows) {
    add(months, monthKey(r.fecha), 'emisiones', Math.abs(r.importe))
    add(months, monthKey(r.ultpag || r.fecha), 'recuperos', Math.abs(r.pagos))
    add(months, monthKey(r.fecha), 'saldo', r.importe - r.pagos)
  }
  return [...months.values()]
    .sort((a, b) => a.key.localeCompare(b.key))
    .slice(-14)
    .map((m) => {
      const [y, mo] = m.key.split('-')
      const names = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
      return {
        label: `${names[parseInt(mo, 10) - 1]} ${y.slice(2)}`,
        emisiones: Math.round(m.emisiones * 100) / 100,
        recuperos: Math.round(m.recuperos * 100) / 100,
        saldo: Math.round(m.saldo * 100) / 100,
      }
    })
}

export function clientProfile(rows, refDate) {
  if (!rows.length) return null
  const brandMap = new Map()
  let bruto = 0
  let acreedor = 0
  let moraMax = 0
  let ultpag = null
  const buckets = emptyBuckets()
  const cbts = rows.map((r) => {
    const mora = moraOfRow(r, refDate)
    if (!brandMap.has(r.brand)) brandMap.set(r.brand, { brand: r.brand, bruto: 0, acreedor: 0, comprobantes: 0 })
    const b = brandMap.get(r.brand)
    b.comprobantes += 1
    if (r.saldo > 0) {
      b.bruto += r.saldo
      bruto += r.saldo
      buckets[bucketOf(mora)] += r.saldo
      moraMax = Math.max(moraMax, mora)
    } else {
      b.acreedor += -r.saldo
      acreedor += -r.saldo
    }
    if (r.ultpag && (!ultpag || r.ultpag > ultpag)) ultpag = r.ultpag
    return {
      cbt: r.cbt,
      brand: r.brand,
      fecha: r.fecha,
      vecmto: r.vecmto,
      mora: Math.max(0, mora),
      importe: r.importe,
      pagos: r.pagos,
      saldo: r.saldo,
      fp: r.fp,
      ultpag: r.ultpag,
    }
  })
  const first = rows[0]
  return {
    cliente: first.cliente,
    nro: first.nro,
    localidad: first.localidad,
    domicilio: first.domicilio,
    vendor: first.vendor,
    bruto,
    acreedor,
    neto: bruto - acreedor,
    moraMax,
    ultpag,
    creditor: first.creditor,
    riesgo: classifyRisk({ mora: moraMax, creditor: first.creditor, ultpag, refDate }),
    brands: [...brandMap.values()].sort((a, b) => b.bruto - a.bruto),
    buckets,
    cbts: cbts.sort((a, b) => (b.vecmto || '').localeCompare(a.vecmto || '')),
  }
}
