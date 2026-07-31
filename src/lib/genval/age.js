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
