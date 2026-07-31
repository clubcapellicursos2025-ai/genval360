const esAR = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const esARCompact = new Intl.NumberFormat('es-AR', {
  notation: 'compact',
  style: 'currency',
  currency: 'ARS',
  maximumFractionDigits: 1,
})

export function fmtMoney(value) {
  const n = Number(value) || 0
  return esAR.format(n)
}

export function fmtCompact(value) {
  return esARCompact.format(Number(value) || 0)
}

export function fmtPct(value, digits = 1) {
  const n = Number(value) || 0
  return `${n.toLocaleString('es-AR', { maximumFractionDigits: digits, minimumFractionDigits: digits })}%`
}

export function fmtInt(value) {
  return (Number(value) || 0).toLocaleString('es-AR')
}

export function fmtDate(iso) {
  if (!iso) return '—'
  const [y, m, d] = iso.split('-')
  if (!y || !m || !d) return iso
  return `${d}/${m}/${y}`
}

export function fmtDateShort(iso) {
  if (!iso) return '—'
  const [, m, d] = iso.split('-')
  return `${d}/${m}`
}

export function signClass(value) {
  if (value < 0) return 'text-danger-500'
  return 'text-ink-light dark:text-ink-dark'
}

export function cls(...parts) {
  return parts.filter(Boolean).join(' ')
}
