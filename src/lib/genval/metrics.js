import { AGING_BUCKETS, CRITICAL_BUCKET_KEYS, RISK_SEGMENTS } from './schema.js'
import { bucketOf, moraOfRow, moraVentaOf, moraVtoOf, diasSinPago, pagadoPct, pagoEstado, classifyRisk } from './age.js'

export const emptyBuckets = () =>
  Object.fromEntries(AGING_BUCKETS.map((b) => [b.key, 0]))

/**
 * Antigüedad de la cartera. dimension: 'vto' (desde vencimiento, mora autoritativa)
 * o 'venta' (días desde la emisión/venta).
 */
export function bucketize(rows, refDate, { dimension = 'vto' } = {}) {
  const buckets = emptyBuckets()
  let acreedor = 0
  const moraOf = dimension === 'venta' ? moraVentaOf : moraOfRow
  for (const row of rows) {
    if (row.saldo <= 0) {
      acreedor += -row.saldo
      continue
    }
    const mora = moraOf(row, refDate)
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
  const { buckets: bucketsVenta } = bucketize(rows, refDate, { dimension: 'venta' })
  const totalBruto = Object.values(buckets).reduce((a, b) => a + b, 0) + acreedor
  const netoReal = totalBruto - acreedor

  const critico = CRITICAL_BUCKET_KEYS.reduce((a, k) => a + (buckets[k] || 0), 0)
  const morosidadCriticaPct = totalBruto > 0 ? (critico / totalBruto) * 100 : 0

  const rowsPos = rows.filter((r) => r.saldo > 0)
  const pesoMora = rowsPos.reduce((acc, r) => acc + r.saldo * moraOfRow(r, refDate), 0)
  const pesoMoraVenta = rowsPos.reduce((acc, r) => acc + r.saldo * moraVentaOf(r, refDate), 0)
  const saldoPosTotal = rowsPos.reduce((acc, r) => acc + r.saldo, 0)
  const ticketPromedio = saldoPosTotal > 0 ? pesoMora / saldoPosTotal : 0
  const ticketPromedioVenta = saldoPosTotal > 0 ? pesoMoraVenta / saldoPosTotal : 0

  const emitido = rows.reduce((a, r) => a + Math.abs(r.importe), 0)
  const cobrado = rows.reduce((a, r) => a + Math.abs(r.pagos), 0)

  return {
    totalBruto,
    netoReal,
    acreedor,
    buckets,
    bucketsVenta,
    morosidadCriticaPct,
    ticketPromedio,
    ticketPromedioVenta,
    emitido,
    cobrado,
    pctCobrado: emitido > 0 ? (cobrado / emitido) * 100 : 0,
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
        emitido: 0,
        cobrado: 0,
        moraMax: 0,
        moraVentaMax: 0,
        diasSinPago: null,
        comprobantes: 0,
        brands: new Set(),
        creditor: false,
      })
    }
    const g = map.get(key)
    g.comprobantes += 1
    g.brands.add(row.brand)
    g.emitido += Math.abs(row.importe)
    g.cobrado += Math.abs(row.pagos)
    if (row.saldo > 0) {
      g.bruto += row.saldo
      g.moraMax = Math.max(g.moraMax, moraOfRow(row, refDate))
      g.moraVentaMax = Math.max(g.moraVentaMax, moraVentaOf(row, refDate))
    } else {
      g.acreedor += -row.saldo
    }
    const dsp = diasSinPago(row, refDate)
    if (dsp != null) g.diasSinPago = g.diasSinPago == null ? dsp : Math.max(g.diasSinPago, dsp)
    if (row.creditor) g.creditor = true
  }
  const list = [...map.values()]
  for (const g of list) {
    g.saldo = g.bruto - g.acreedor
    g.brands = [...g.brands]
    g.pctCobrado = g.emitido > 0 ? (g.cobrado / g.emitido) * 100 : 0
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

/**
 * Cartera por plazo de vencimiento: separa lo ya vencido de lo que vence
 * próximamente. Usa la mora desde vencimiento (moraVtoOf).
 *  - 'vencido'     mora > 0
 *  - 'vence_30'    vence dentro de 1..30 días
 *  - 'vence_60'    vence dentro de 31..60 días
 *  - 'posterior'   vence en más de 60 días (o sin fecha)
 */
export function carteraPorPlazo(rows, refDate) {
  const seg = {
    vencido: { label: 'Vencido', bruto: 0, acreedor: 0, neto: 0, cbts: 0, cuentas: new Set(), pesoMora: 0 },
    vence_30: { label: 'Vence en 1-30 días', bruto: 0, acreedor: 0, neto: 0, cbts: 0, cuentas: new Set(), pesoMora: 0 },
    vence_60: { label: 'Vence en 31-60 días', bruto: 0, acreedor: 0, neto: 0, cbts: 0, cuentas: new Set(), pesoMora: 0 },
    posterior: { label: 'Vence en +60 días / sin fecha', bruto: 0, acreedor: 0, neto: 0, cbts: 0, cuentas: new Set(), pesoMora: 0 },
  }
  for (const r of rows) {
    const mora = moraVtoOf(r, refDate)
    const key = mora > 0 ? 'vencido' : mora > -30 ? 'vence_30' : mora > -60 ? 'vence_60' : 'posterior'
    const g = seg[key]
    g.cbts += 1
    g.cuentas.add(r.nro || r.cliente)
    if (r.saldo > 0) {
      g.bruto += r.saldo
      if (mora > 0) g.pesoMora += r.saldo * mora
    }
    else g.acreedor += -r.saldo
  }
  for (const g of Object.values(seg)) {
    g.neto = g.bruto - g.acreedor
    g.cuentas = g.cuentas.size
    g.promedioMora = g.bruto > 0 ? g.pesoMora / g.bruto : 0
  }
  return seg
}

/**
 * Comportamiento de pago por cuenta: emitido, cobrado, % cobrado,
 * estado de sus comprobantes y último pago. Para detectar clientes que
 * pagan poco y a destiempo.
 */
export function comportamientoPago(rows, refDate, { minEmitido = 0 } = {}) {
  const map = new Map()
  for (const row of rows) {
    const key = row.nro || row.cliente
    if (!map.has(key)) {
      map.set(key, {
        nro: key,
        cliente: row.cliente,
        localidad: row.localidad,
        vendor: row.vendor,
        emitido: 0,
        cobrado: 0,
        saldo: 0,
        cbts: 0,
        impagas: 0,
        parciales: 0,
        pagadas: 0,
        acreedoras: 0,
        ultpag: null,
        diasSinPago: null,
      })
    }
    const g = map.get(key)
    g.cbts += 1
    g.emitido += Math.abs(row.importe)
    g.cobrado += Math.abs(row.pagos)
    g.saldo += row.saldo
    const est = pagoEstado(row)
    g[est === 'acreedor' ? 'acreedoras' : est === 'pagado' ? 'pagadas' : est === 'parcial' ? 'parciales' : 'impagas'] += 1
    if (row.ultpag && (!g.ultpag || row.ultpag > g.ultpag)) g.ultpag = row.ultpag
    const dsp = diasSinPago(row, refDate)
    if (dsp != null) g.diasSinPago = g.diasSinPago == null ? dsp : Math.max(g.diasSinPago, dsp)
  }
  const list = [...map.values()]
  for (const g of list) g.pctCobrado = g.emitido > 0 ? (g.cobrado / g.emitido) * 100 : 0
  return list.filter((g) => g.emitido >= minEmitido).sort((a, b) => b.saldo - a.saldo)
}

/**
 * Plan de cobranza por vendedor: agrupa por VEND la cartera vencida con
 * prioridad (mora + saldo), % cobrado y días sin pago.
 */
export function planCobranza(rows, refDate) {
  const vendors = new Map()
  for (const row of rows) {
    const vk = row.vendor ?? 'SIN'
    if (!vendors.has(vk)) {
      vendors.set(vk, { vendor: vk, clientes: new Map(), cbts: 0, vencidoBruto: 0, vencidoNeto: 0, totalSaldo: 0 })
    }
    const v = vendors.get(vk)
    v.cbts += 1
    v.totalSaldo += row.saldo
    if (row.saldo > 0) v.vencidoBruto += row.saldo
    else v.vencidoNeto += -row.saldo
    const ck = row.nro || row.cliente
    if (!v.clientes.has(ck)) {
      v.clientes.set(ck, {
        nro: ck,
        cliente: row.cliente,
        localidad: row.localidad,
        saldo: 0,
        brutoVencido: 0,
        moraMax: 0,
        pctCobrado: 0,
        diasSinPago: null,
        emitido: 0,
        cobrado: 0,
        cbts: 0,
        impagas: 0,
        parciales: 0,
      })
    }
    const c = v.clientes.get(ck)
    c.cbts += 1
    c.emitido += Math.abs(row.importe)
    c.cobrado += Math.abs(row.pagos)
    if (row.saldo > 0) {
      c.saldo += row.saldo
      const m = moraOfRow(row, refDate)
      if (m > 0) c.brutoVencido += row.saldo
      c.moraMax = Math.max(c.moraMax, m)
    }
    const est = pagoEstado(row)
    if (est === 'parcial') c.parciales += 1
    if (est === 'impago') c.impagas += 1
    const dsp = diasSinPago(row, refDate)
    if (dsp != null) c.diasSinPago = c.diasSinPago == null ? dsp : Math.max(c.diasSinPago, dsp)
  }
  const out = []
  for (const v of vendors.values()) {
    const clientes = [...v.clientes.values()]
    for (const c of clientes) c.pctCobrado = c.emitido > 0 ? (c.cobrado / c.emitido) * 100 : 0
    clientes.sort((a, b) => b.moraMax - a.moraMax || b.saldo - a.saldo)
    v.clientes = clientes
    v.cuentas = clientes.length
    out.push(v)
  }
  return out.sort((a, b) => (a.vendor === 'SIN' ? 1 : b.vendor === 'SIN' ? -1 : a.vendor - b.vendor))
}

export function clientProfile(rows, refDate) {
  if (!rows.length) return null
  const brandMap = new Map()
  let bruto = 0
  let acreedor = 0
  let emitido = 0
  let cobrado = 0
  let moraMax = 0
  let moraVentaMax = 0
  let ultpag = null
  const buckets = emptyBuckets()
  const bucketsVenta = emptyBuckets()
  const estados = { impago: 0, parcial: 0, pagado: 0, acreedor: 0 }
  const cbts = rows.map((r) => {
    const mora = moraOfRow(r, refDate)
    const moraVenta = moraVentaOf(r, refDate)
    if (!brandMap.has(r.brand)) brandMap.set(r.brand, { brand: r.brand, bruto: 0, acreedor: 0, comprobantes: 0 })
    const b = brandMap.get(r.brand)
    b.comprobantes += 1
    emitido += Math.abs(r.importe)
    cobrado += Math.abs(r.pagos)
    const est = pagoEstado(r)
    estados[est] += 1
    if (r.saldo > 0) {
      b.bruto += r.saldo
      bruto += r.saldo
      buckets[bucketOf(mora)] += r.saldo
      bucketsVenta[bucketOf(moraVenta)] += r.saldo
      moraMax = Math.max(moraMax, mora)
      moraVentaMax = Math.max(moraVentaMax, moraVenta)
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
      moraVenta: Math.max(0, moraVenta),
      diasSinPago: diasSinPago(r, refDate),
      importe: r.importe,
      pagos: r.pagos,
      recargo: r.recargo || 0,
      saldo: r.saldo,
      pagadoPct: pagadoPct(r),
      estado: est,
      fp: r.fp,
      ultpag: r.ultpag,
      vendor: r.vendor,
    }
  })
  const first = rows[0]
  return {
    cliente: first.cliente,
    nro: first.nro,
    localidad: first.localidad,
    domicilio: first.domicilio,
    cuit: first.cuit || null,
    vendor: first.vendor,
    bruto,
    acreedor,
    neto: bruto - acreedor,
    emitido,
    cobrado,
    pctCobrado: emitido > 0 ? (cobrado / emitido) * 100 : 0,
    moraMax,
    moraVentaMax,
    ultpag,
    diasSinPago: ultpag ? diasSinPago({ ultpag }, refDate) : null,
    creditor: first.creditor,
    riesgo: classifyRisk({ mora: moraMax, creditor: first.creditor, ultpag, refDate }),
    estados,
    brands: [...brandMap.values()].sort((a, b) => b.bruto - a.bruto),
    buckets,
    bucketsVenta,
    cbts: cbts.sort((a, b) => (b.vecmto || '').localeCompare(a.vecmto || '')),
  }
}
