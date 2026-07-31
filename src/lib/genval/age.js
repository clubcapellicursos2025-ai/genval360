import { AGING_BUCKETS, CRITICAL_BUCKET_KEYS } from './schema.js'
import { dateDiffDays } from './sample.js'

export function moraOf(vecmtoISO, refDate) {
  if (!vecmtoISO || !refDate) return 0
  return dateDiffDays(vecmtoISO, refDate)
}

/**
 * Mora autoritativa de una fila: usa la MORA declarada por el archivo GENVAL
 * cuando está disponible; si no, la calcula contra VECMTO/refDate.
 */
export function moraOfRow(row, refDate) {
  if (row && typeof row.mora === 'number') return row.mora
  return moraOf(row?.vecmto, refDate)
}

/**
 * Dimensión 1 — días transcurridos DESDE LA VENTA (emisión): cuánto hace que se vendió.
 */
export function moraVentaOf(row, refDate) {
  return dateDiffDays(row?.fecha, refDate)
}

/**
 * Dimensión 2 — días de atraso DESDE EL VENCIMIENTO: si venció, > 0; si aún no venció, <= 0.
 */
export function moraVtoOf(row, refDate) {
  return moraOf(row?.vecmto, refDate)
}

/**
 * Días desde el último pago registrado (null si nunca pagó).
 */
export function diasSinPago(row, refDate) {
  if (!row?.ultpag || !refDate) return null
  return dateDiffDays(row.ultpag, refDate)
}

/**
 * Porcentaje cobrado sobre el importe emitido (0..1). Maneja importe 0 y pagos parciales.
 */
export function pagadoPct(row) {
  if (!row || !row.importe) return 0
  return row.pagos / Math.abs(row.importe)
}

/**
 * Estado de pago de un comprobante.
 *  - 'acreedor'  saldo a favor (NC / anticipo)
 *  - 'pagado'    pagos >= importe (saldo 0)
 *  - 'parcial'   hubo pagos pero queda saldo pendiente
 *  - 'impago'    nunca pagó (o pagos nulos)
 */
export function pagoEstado(row) {
  if (!row) return 'impago'
  if (row.saldo < -0.005) return 'acreedor'
  if (row.importe > 0 && row.pagos >= row.importe - 0.005) return 'pagado'
  if (row.pagos > 0.005) return 'parcial'
  return 'impago'
}

export function bucketOf(mora) {
  const m = Math.round(mora || 0)
  if (m <= 0) return 'al_dia'
  for (const b of AGING_BUCKETS) {
    if (b.order === 0) continue
    if (b.max == null || m <= b.max) return b.key
  }
  return '150_mas'
}

export function bucketLabel(key) {
  const b = AGING_BUCKETS.find((x) => x.key === key)
  return b ? b.label : key
}

export function bucketColor(key) {
  const b = AGING_BUCKETS.find((x) => x.key === key)
  return b ? b.color : '#94a3b8'
}

export function isCriticalBucket(key) {
  return CRITICAL_BUCKET_KEYS.includes(key)
}

export function classifyRisk({
  mora = 0,
  creditor = false,
  ultpag = null,
  refDate = null,
} = {}) {
  if (creditor) return 'acreedor'
  const overdue = Math.round(mora)
  if (overdue <= 0) return 'al_dia'
  if (overdue > 120) return 'incobrable'
  if (overdue > 60) return 'moroso_ocasional'

  if (refDate && ultpag) {
    const daysSincePayment = dateDiffDays(ultpag, refDate)
    if (daysSincePayment > 90 && overdue > 30) return 'incobrable'
  }
  return 'moroso_ocasional'
}
