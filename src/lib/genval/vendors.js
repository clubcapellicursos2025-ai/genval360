import { bucketOf, moraOf, moraOfRow } from './age.js'

export function vendorStats(rows, refDate) {
  const map = new Map()
  for (const row of rows) {
    const v = row.vendor
    if (v == null) continue
    if (!map.has(v)) {
      map.set(v, {
        vendor: v,
        comprobantes: 0,
        asignado: 0,
        recuperos: 0,
        saldo: 0,
        moraMax: 0,
      })
    }
    const g = map.get(v)
    g.comprobantes += 1
    g.asignado += Math.abs(row.importe)
    g.recuperos += Math.abs(row.pagos)
    g.saldo += row.saldo
    g.moraMax = Math.max(g.moraMax, moraOfRow(row, refDate))
  }
  const list = [...map.values()].map((g) => ({
    ...g,
    saldo: Math.round(g.saldo * 100) / 100,
    efectividad: g.asignado > 0 ? (g.recuperos / g.asignado) * 100 : 0,
  }))
  return list.sort((a, b) => b.saldo - a.saldo)
}

const BUCKET_WEIGHT = {
  al_dia: 1,
  h30: 4,
  '31_60': 12,
  '61_90': 28,
  '91_120': 60,
  '120_150': 100,
  '150_mas': 180,
}

function riskExposure(row, refDate) {
  const mora = moraOfRow(row, refDate)
  const bucket = bucketOf(mora)
  const saldo = Math.max(0, row.saldo)
  return saldo * BUCKET_WEIGHT[bucket]
}

export function buildActionPlan(rows, refDate, vendorId = null) {
  const scoped = vendorId == null ? rows : rows.filter((r) => r.vendor === vendorId)
  const accounts = new Map()
  for (const row of scoped) {
    const key = row.nro || row.cliente
    if (!accounts.has(key)) {
      accounts.set(key, {
        nro: key,
        cliente: row.cliente,
        localidad: row.localidad,
        vendor: row.vendor,
        saldo: 0,
        moraMax: 0,
        comprobantes: 0,
      })
    }
    const g = accounts.get(key)
    g.saldo += row.saldo
    g.moraMax = Math.max(g.moraMax, moraOfRow(row, refDate))
    g.comprobantes += 1
  }
  return [...accounts.values()]
    .map((g) => ({ ...g, saldo: Math.round(g.saldo * 100) / 100 }))
    .sort((a, b) => b.moraMax - a.moraMax || b.saldo - a.saldo || a.cliente.localeCompare(b.cliente))
}

export function buildTaskList(rows, refDate, vendorId = null) {
  const scoped = vendorId == null ? rows : rows.filter((r) => r.vendor === vendorId)
  const exposure = new Map()
  for (const row of scoped) {
    const key = row.nro || row.cliente
    if (!exposure.has(key)) {
      exposure.set(key, {
        nro: key,
        cliente: row.cliente,
        localidad: row.localidad,
        vendor: row.vendor,
        saldo: 0,
        moraMax: 0,
        ultpag: null,
        comprobantes: 0,
      })
    }
    const g = exposure.get(key)
    g.saldo += row.saldo
    g.moraMax = Math.max(g.moraMax, moraOfRow(row, refDate))
    if (row.ultpag && (!g.ultpag || row.ultpag > g.ultpag)) g.ultpag = row.ultpag
    g.comprobantes += 1
  }
  return [...exposure.values()]
    .map((g) => {
      const mora = Math.max(0, g.moraMax)
      const daysWithoutPay = g.ultpag ? moraOf(g.ultpag, refDate) : mora + 90
      const exposureScore = Math.max(0, g.saldo) * (BUCKET_WEIGHT[bucketOf(mora)] || 1)
      const priority =
        mora > 90 ? 'crítica' : mora > 30 ? 'alta' : daysWithoutPay > 45 ? 'media' : 'baja'
      return {
        ...g,
        saldo: Math.round(g.saldo * 100) / 100,
        mora,
        diasSinPago: Math.max(0, Math.round(daysWithoutPay)),
        exposureScore: Math.round(exposureScore),
        priority,
      }
    })
    .filter((g) => g.saldo > 0)
    .sort((a, b) => b.exposureScore - a.exposureScore)
}
