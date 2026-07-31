import { AGING_BUCKETS } from './schema.js'
import { bucketOf, moraOfRow } from './age.js'

export const emptyBuckets = () => Object.fromEntries(AGING_BUCKETS.map((b) => [b.key, 0]))

/**
 * Resumen por vendedor (deuda en calle, vendido, cobrado, clientes, facturas, aging).
 * @param {Array} rows
 * @param {string} refDate
 * @param {object} [opts] { vendors: number[]|null } filtra por códigos
 */
export function vendorSummary(rows, refDate, { vendors = null } = {}) {
  const map = new Map()
  for (const r of rows) {
    if (vendors && vendors.length && !vendors.includes(r.vendor)) continue
    const vk = r.vendor ?? 'SIN'
    if (!map.has(vk)) {
      map.set(vk, {
        vendor: r.vendor,
        clientes: new Set(),
        cbts: 0,
        importe: 0,
        pagos: 0,
        bruto: 0,
        acreedor: 0,
        saldo: 0,
        moraPeso: 0,
        moraMax: 0,
        brands: new Set(),
        zonas: new Set(),
        buckets: emptyBuckets(),
      })
    }
    const g = map.get(vk)
    g.cbts += 1
    g.importe += r.importe
    g.pagos += r.pagos
    g.saldo += r.saldo
    g.clientes.add(r.nro || r.cliente)
    g.brands.add(r.brand)
    g.zonas.add(r.localidad)
    if (r.saldo > 0) {
      g.bruto += r.saldo
      const m = moraOfRow(r, refDate)
      g.moraPeso += r.saldo * m
      g.moraMax = Math.max(g.moraMax, m)
      g.buckets[bucketOf(m)] += r.saldo
    } else {
      g.acreedor += -r.saldo
    }
  }
  return [...map.values()]
    .map((g) => {
      g.clientes = g.clientes.size
      g.brands = [...g.brands]
      g.zonas = [...g.zonas]
      g.moraMedia = g.bruto > 0 ? g.moraPeso / g.bruto : 0
      g.cobranzaPct = g.importe > 0 ? (g.pagos / g.importe) * 100 : 0
      g.neto = g.bruto - g.acreedor
      return g
    })
    .sort((a, b) => b.saldo - a.saldo)
}

function facturaOf(r, refDate) {
  const m = Math.max(0, moraOfRow(r, refDate))
  return {
    cbt: r.cbt,
    fecha: r.fecha,
    vecmto: r.vecmto,
    importe: r.importe,
    pagos: r.pagos,
    saldo: r.saldo,
    mora: m,
    brand: r.brand,
    flagged: r.flagged,
    isPag: r.isPag,
  }
}

const byVtoDesc = (a, b) => (b.vecmto || '').localeCompare(a.vecmto || '')

/**
 * Relación cliente → vendedores: quiénes le vendieron, con facturas y montos.
 */
export function clientVendors(rows, refDate, nro) {
  const scoped = rows.filter((r) => String(r.nro) === String(nro))
  const first = scoped[0]
  const map = new Map()
  for (const r of scoped) {
    const vk = r.vendor ?? 'SIN'
    if (!map.has(vk)) {
      map.set(vk, { vendor: r.vendor, cbts: 0, importe: 0, pagos: 0, saldo: 0, brands: new Set(), facturas: [] })
    }
    const g = map.get(vk)
    g.cbts += 1
    g.importe += r.importe
    g.pagos += r.pagos
    g.saldo += r.saldo
    g.brands.add(r.brand)
    g.facturas.push(facturaOf(r, refDate))
  }
  const vendors = [...map.values()]
    .map((g) => ({ ...g, brands: [...g.brands], facturas: g.facturas.sort(byVtoDesc) }))
    .sort((a, b) => b.saldo - a.saldo)
  return {
    cliente: first?.cliente,
    nro: String(nro),
    localidad: first?.localidad,
    domicilio: first?.domicilio,
    cuit: first?.cuit,
    importe: vendors.reduce((a, v) => a + v.importe, 0),
    pagos: vendors.reduce((a, v) => a + v.pagos, 0),
    saldo: vendors.reduce((a, v) => a + v.saldo, 0),
    cbts: vendors.reduce((a, v) => a + v.cbts, 0),
    vendors,
  }
}

/**
 * Relación vendedor → clientes: a quiénes les vendió, con facturas y montos.
 */
export function vendorClients(rows, refDate, vendor) {
  const scoped = rows.filter((r) => r.vendor === Number(vendor))
  const map = new Map()
  for (const r of scoped) {
    const key = r.nro || r.cliente
    if (!map.has(key)) {
      map.set(key, {
        nro: key,
        cliente: r.cliente,
        localidad: r.localidad,
        cbts: 0,
        importe: 0,
        pagos: 0,
        saldo: 0,
        moraMax: 0,
        brands: new Set(),
        facturas: [],
      })
    }
    const g = map.get(key)
    g.cbts += 1
    g.importe += r.importe
    g.pagos += r.pagos
    g.saldo += r.saldo
    g.brands.add(r.brand)
    const m = moraOfRow(r, refDate)
    g.moraMax = Math.max(g.moraMax, m)
    g.facturas.push(facturaOf(r, refDate))
  }
  return [...map.values()]
    .map((g) => ({ ...g, brands: [...g.brands], facturas: g.facturas.sort(byVtoDesc) }))
    .sort((a, b) => b.saldo - a.saldo)
}

/**
 * Matriz cliente×vendedor: cuántos vendedores atendieron a cada cliente.
 */
export function clientVendorMatrix(rows, refDate) {
  const byClient = new Map()
  for (const r of rows) {
    const key = r.nro || r.cliente
    if (!byClient.has(key)) {
      byClient.set(key, { nro: key, cliente: r.cliente, localidad: r.localidad, vendors: new Map(), cbts: 0, saldo: 0 })
    }
    const c = byClient.get(key)
    const vk = r.vendor ?? 'SIN'
    if (!c.vendors.has(vk)) {
      c.vendors.set(vk, { vendor: r.vendor, cbts: 0, importe: 0, pagos: 0, saldo: 0 })
    }
    const v = c.vendors.get(vk)
    v.cbts += 1
    v.importe += r.importe
    v.pagos += r.pagos
    v.saldo += r.saldo
    c.cbts += 1
    c.saldo += r.saldo
  }
  return [...byClient.values()].map((c) => ({
    ...c,
    vendors: [...c.vendors.values()].sort((a, b) => b.saldo - a.saldo),
  }))
}
