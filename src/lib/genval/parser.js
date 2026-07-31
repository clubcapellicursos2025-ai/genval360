import {
  BRANDS,
  UNKNOWN_BRAND,
  CLIENT_LAYOUT,
  COMPROBANTE_RE,
  TAIL_RE,
  TITLE_DATE_RE,
} from './schema.js'

/**
 * Normaliza un monto en formato ARS: `57.582,21`, `-7.671,37`, `0,00`.
 */
export function parseArgAmount(raw) {
  if (raw == null) return 0
  const s = String(raw).trim()
  if (!s) return 0
  let sign = 1
  let t = s
  if (t.startsWith('(') && t.endsWith(')')) {
    sign = -1
    t = t.slice(1, -1)
  } else if (t.endsWith('-')) {
    sign = -1
    t = t.slice(0, -1)
  } else if (t.startsWith('-')) {
    sign = -1
    t = t.slice(1)
  }
  t = t.replace(/\.(?=\d{3}(?!\d))/g, '').replace(',', '.')
  const n = parseFloat(t)
  if (Number.isNaN(n)) return 0
  return Math.round(n * sign * 100) / 100
}

/** Alias mantenido por compatibilidad con el formato legacy. */
export function normalizeAmount(raw) {
  return parseArgAmount(raw)
}

/**
 * Fecha GENVAL: `DDMMYY` (6) o `DMMYY` (5, día de un dígito).
 */
export function parseGenvalDate(raw, { fallbackToday = false } = {}) {
  if (raw == null) return null
  const s = String(raw).trim().replace(/\s+/g, '')
  if (!s) return null
  let m = s.match(/(\d{1,2})\s*[/\-.]\s*(\d{1,2})\s*[/\-.]\s*(\d{2,4})/)
  if (!m) {
    if (s.length === 6) m = s.match(/^(\d{2})(\d{2})(\d{2})$/)
    else if (s.length === 5) m = s.match(/^(\d)(\d{2})(\d{2})$/)
    if (m && s.length === 5) m = [s, m[1].padStart(2, '0'), m[2], m[3]]
  }
  if (!m) return null
  let [, dd, mm, yyyy] = m
  dd = String(dd).padStart(2, '0')
  mm = String(mm).padStart(2, '0')
  if (yyyy.length === 2) {
    const y = parseInt(yyyy, 10)
    yyyy = y >= 70 ? `19${yyyy}` : `20${yyyy}`
  }
  if (yyyy.length === 3) yyyy = `2${yyyy}`
  const iso = `${yyyy}-${mm}-${dd}`
  const d = new Date(`${iso}T00:00:00`)
  if (Number.isNaN(d.getTime())) return fallbackToday ? todayISO() : null
  return iso
}

export function todayISO() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export function toDDMMAA(iso) {
  if (!iso) return ''
  const [y, m, d] = iso.split('-')
  return `${d.slice(-2)}${m}${y.slice(-2)}`
}

function isClientRow(line) {
  if (line.length < 50) return false
  if (line[0] !== ' ') return false
  if (COMPROBANTE_RE.test(line)) return false
  const nro = line.slice(CLIENT_LAYOUT.nro[0], CLIENT_LAYOUT.nro[1])
  if (!/^\d{5}$/.test(nro)) return false
  const n = parseInt(nro, 10)
  return n >= 10000 && n <= 99990
}

function parseClientRow(line) {
  const [cs, ce] = CLIENT_LAYOUT.cliente
  const [ns, ne] = CLIENT_LAYOUT.nro
  const [ls, le] = CLIENT_LAYOUT.localidad
  const [ds, de] = CLIENT_LAYOUT.domicilio
  const tail = line.slice(de).trim()
  let cuit = null
  const cm = tail.match(/\/\s*(\d{11})/)
  if (cm) cuit = cm[1]
  return {
    cliente: line.slice(cs, ce).trim().toUpperCase(),
    nro: line.slice(ns, ne).trim(),
    localidad: line.slice(ls, le).trim().toUpperCase(),
    domicilio: line.slice(ds, de).trim().toUpperCase(),
    cuit,
  }
}

function parseComprobanteRow(line) {
  const m = line.match(COMPROBANTE_RE)
  if (!m) return null
  const [, moraRaw, pag, vecmtoRaw, cbt, fechaRaw, dato1, crdt3, dato4, tailRaw] = m

  const isPag = pag === 'PAG'
  const mora = isPag ? 0 : parseInt(moraRaw, 10) || 0
  const importe = parseArgAmount(dato1)
  const pagos = parseArgAmount(crdt3)
  const saldo = parseArgAmount(dato4)
  const creditor = isPag || saldo < 0

  // Líneas con 4º monto: el recargo/interés extra cae pegado a la cola y
  // rompería el parseo de TAIL. Lo separamos: saldo = importe - pagos + recargo.
  let recargo = 0
  let tail = (tailRaw || '').trim()
  const firstSpace = tail.indexOf(' ')
  const firstTok = (firstSpace >= 0 ? tail.slice(0, firstSpace) : tail).trim()
  if (/^-?\(?[\d.,]+\)?$/.test(firstTok) && /[,()]/.test(firstTok)) {
    recargo = parseArgAmount(firstTok)
    tail = tail.slice(firstSpace).trim()
  }

  const tm = tail.match(TAIL_RE)
  const ultpag = tm ? parseGenvalDate(tm[1] || '') : null
  const vendor = tm && tm[2] ? parseInt(tm[2], 10) : null
  const brandRaw = tm && tm[3] ? tm[3].trim().toUpperCase() : ''
  const brand = brandRaw in BRANDS ? brandRaw : UNKNOWN_BRAND

  return {
    mora,
    isPag,
    creditor,
    vecmto: parseGenvalDate(vecmtoRaw),
    cbt: cbt.trim(),
    fecha: parseGenvalDate(fechaRaw),
    importe,
    pagos,
    recargo,
    saldo,
    ultpag,
    vendor: vendor >= 1 && vendor <= 26 ? vendor : null,
    brand,
    fp: '',
    flagged: line[0] === '*',
  }
}

/**
 * Parsea el archivo GENVAL real (formato SICAR, columnas fijas).
 */
export function parseGenvalText(text, { dedupe = true } = {}) {
  const rows = []
  const logs = []
  let currentClient = null
  let clientCount = 0
  let skipCount = 0
  let refDate = null

  const lines = String(text).split(/\r?\n/)
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]
    if (!line || !line.trim()) continue

    if (!refDate) {
      const tm = line.match(TITLE_DATE_RE)
      if (tm) {
        refDate = parseGenvalDate(`${tm[1]}${tm[2]}${tm[3]}${tm[3].length === 2 ? '' : ''}`)
        if (tm[3].length === 4) refDate = `${tm[3]}-${tm[2].padStart(2, '0')}-${tm[1].padStart(2, '0')}`
      }
    }

    if (isClientRow(line)) {
      currentClient = parseClientRow(line)
      clientCount += 1
      continue
    }

    const parsed = parseComprobanteRow(line)
    if (!parsed) {
      if (/[0-9]/.test(line) && !/^[\s\-=_*+]+$/.test(line)) {
        skipCount += 1
        logs.push({ line: i + 1, level: 'info', message: 'línea sin datos' })
      }
      continue
    }
    if (!currentClient) {
      logs.push({ line: i + 1, level: 'warn', message: 'comprobante sin cuenta previa; se omite' })
      continue
    }

    rows.push({
      kind: 'row',
      ...currentClient,
      ...parsed,
      refKey: `${currentClient.nro}|${parsed.cbt}|${parsed.fecha || ''}`,
      raw: line,
    })
  }

  let deduped = rows
  if (dedupe) {
    const seen = new Map()
    deduped = []
    for (const row of rows) {
      const existing = seen.get(row.refKey)
      if (existing) {
        if (row.raw !== existing.raw) {
          logs.push({ line: -1, level: 'info', message: `duplicado ${row.refKey}: se conserva el último` })
        }
        deduped[deduped.indexOf(existing)] = row
        continue
      }
      seen.set(row.refKey, row)
      deduped.push(row)
    }
  }

  return {
    rows: deduped,
    total: deduped.length,
    skipped: skipCount,
    headersDetected: clientCount > 0 ? 1 : 0,
    clientes: clientCount,
    refDate,
    brandsFound: [...new Set(deduped.map((r) => r.brand).filter((b) => b !== UNKNOWN_BRAND))],
    vendorsFound: [...new Set(deduped.filter((r) => r.vendor != null).map((r) => r.vendor))].sort(
      (a, b) => a - b
    ),
    logs,
  }
}

export function parseGenvalLine(line) {
  const client = isClientRow(line) ? parseClientRow(line) : null
  const comprobante = parseComprobanteRow(line)
  if (comprobante) return { kind: 'row', ...(client || {}), ...comprobante }
  if (client) return { kind: 'client', ...client }
  return null
}
