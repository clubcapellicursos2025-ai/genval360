import {
  BRAND_KEYS,
  CLIENT_LAYOUT,
  UNKNOWN_BRAND,
} from './schema.js'
import { parseGenvalText, toDDMMAA, parseArgAmount } from './parser.js'

export function mulberry32(seed) {
  let a = seed >>> 0
  return function next() {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)]
}

export function randInt(rng, min, max) {
  return Math.floor(rng() * (max - min + 1)) + min
}

export const LOCALIDADES = [
  { nombre: 'S.M. TUCUMAN', provincia: 'TUCUMAN' },
  { nombre: 'YERBA BUENA', provincia: 'TUCUMAN' },
  { nombre: 'TAFI VIEJO', provincia: 'TUCUMAN' },
  { nombre: 'LAS TALITAS', provincia: 'TUCUMAN' },
  { nombre: 'EL MANANTIAL', provincia: 'TUCUMAN' },
  { nombre: 'ACONQUIJA', provincia: 'TUCUMAN' },
  { nombre: 'FAMAILLA', provincia: 'TUCUMAN' },
  { nombre: 'MONTEROS', provincia: 'TUCUMAN' },
  { nombre: 'LULES', provincia: 'TUCUMAN' },
  { nombre: 'BELLA VISTA', provincia: 'TUCUMAN' },
  { nombre: 'BANDA DEL RIO SALI', provincia: 'TUCUMAN' },
  { nombre: 'ALDERETES', provincia: 'TUCUMAN' },
  { nombre: 'SANTIAGO DEL ESTERO', provincia: 'SANTIAGO DEL ESTERO' },
  { nombre: 'LA BANDA', provincia: 'SANTIAGO DEL ESTERO' },
  { nombre: 'TERMAS DE RIO HONDO', provincia: 'SANTIAGO DEL ESTERO' },
  { nombre: 'LAS TERMAS', provincia: 'SANTIAGO DEL ESTERO' },
  { nombre: 'SALTA', provincia: 'SALTA' },
  { nombre: 'METAN', provincia: 'SALTA' },
  { nombre: 'ROSARIO DE LA FRONTERA', provincia: 'SALTA' },
  { nombre: 'SAN RAMON DE LA NUEVA ORAN', provincia: 'SALTA' },
  { nombre: 'TARTAGAL', provincia: 'SALTA' },
  { nombre: 'GENERAL GUEMES', provincia: 'SALTA' },
  { nombre: 'CAFAYATE', provincia: 'SALTA' },
  { nombre: 'SAN SALVADOR DE JUJUY', provincia: 'JUJUY' },
  { nombre: 'PERICO', provincia: 'JUJUY' },
  { nombre: 'PALPALA', provincia: 'JUJUY' },
  { nombre: 'LIBERTADOR GENERAL SAN MARTIN', provincia: 'JUJUY' },
  { nombre: 'HUMAHUACA', provincia: 'JUJUY' },
  { nombre: 'SAN FERNANDO DEL VALLE DE CATAMARCA', provincia: 'CATAMARCA' },
  { nombre: 'ANDALGALA', provincia: 'CATAMARCA' },
  { nombre: 'RECREO', provincia: 'CATAMARCA' },
  { nombre: 'SANTA MARIA', provincia: 'CATAMARCA' },
  { nombre: 'BELEEN', provincia: 'CATAMARCA' },
  { nombre: 'RESISTENCIA', provincia: 'CHACO' },
  { nombre: 'PRESIDENCIA ROQUE SAENZ PENA', provincia: 'CHACO' },
  { nombre: 'FORMOSA', provincia: 'FORMOSA' },
  { nombre: 'CORDOBA', provincia: 'CORDOBA' },
  { nombre: 'ROSARIO', provincia: 'SANTA FE' },
]

const NAMES_A = [
  'JOGUINA',
  'LIMP TODO',
  'DISTRIBUIDORA DEL NORTE',
  'FARMACIA VIDA',
  'PERFUMERIA AURORA',
  'COMERCIAL ANDINA',
  'SUPERMERCADO EL NORTE',
  'MAYORISTA VIRGEN DEL VALLE',
  'COLECTIVIDAD FARMACEUTICA',
  'ABASTECEDORA ALIMENTICIA',
  'CASA DOMINGUEZ',
  'HIJOS DE SANCHEZ',
  'MUNDO BELLEZA',
  'COSMETICOS JACARANDA',
  'DROGUERIA MERIDIANO',
  'CENTRO DE BELLEZA GLAMOUR',
  'LABORATORIO VITAL',
  'EXPRESS FARMACIA',
  'POLIRRUBROS DON PEDRO',
  'KAIROS ALIMENTOS',
  'MINIMARKET ANDALUZ',
  'AGROCOMERCIAL CHACO',
  'SUPER CANDELARIA',
  'DISTRIBUIDORA OLIMAR',
  'PERFUMERIA LASER',
  'TECNOQUIMICA NOA',
  'IMPORTADORA SIGLO',
  'EMPRESA FAMILIAR LUNA',
  'CONSORCIO TUCUMANO',
  'CENTRO ESTETICO ELIS',
  'SALON DE BELLEZA PRIMAVERA',
]

const NAMES_B = ['S.A.', 'S.H.', 'S.R.L.', 'E.I.R.L.', 'S.A.C.I.', 'MONOTRIBUTO', '']

const STREETS = [
  'RIVADAVIA',
  'SAN MARTIN',
  '25 DE MAYO',
  'BELGRANO',
  'MITRE',
  'AV. ALEM',
  'AV. MATERI',
  'SARMIENTO',
  'JUAN BAUTISTA ALBERDI',
  'LAPRIDA',
  'AV. RECTOR COLOMBRES',
  'SAN JUAN',
  'CASEROS',
  'MAIPU',
  'CORDOBA',
  'AV. BENJAMIN ARAOZ',
  'LAS HERAS',
  'CHILE',
  'AV. SOLDATI',
]

const BRAND_WEIGHTS = {
  KEYNORT: 54,
  FULLSTO: 30,
  WELLA: 5,
  SOW: 4,
  FARMAVI: 3,
  "L'OREAL": 4,
}

const BRAND_POOL = Object.entries(BRAND_WEIGHTS).flatMap(([b, w]) => Array(w).fill(b))

const FP_POOL = ['H', 'E', 'C', 'T', 'N']

function toISO(d) {
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export function addDaysISO(iso, days) {
  const d = new Date(`${iso}T00:00:00`)
  d.setDate(d.getDate() + days)
  return toISO(d)
}

export function dateDiffDays(fromISO, toISO) {
  const a = new Date(`${fromISO}T00:00:00`)
  const b = new Date(`${toISO}T00:00:00`)
  return Math.round((b - a) / 86400000)
}

function fmtAmountARS(n) {
  const v = Math.round((n || 0) * 100) / 100
  const abs = Math.abs(v).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return v < 0 ? `-${abs}` : abs
}

function renderClientRow(client) {
  const [cs, ce] = CLIENT_LAYOUT.cliente
  const [ns, ne] = CLIENT_LAYOUT.nro
  const [ls, le] = CLIENT_LAYOUT.localidad
  const [ds, de] = CLIENT_LAYOUT.domicilio
  const cuit = client.cuit
  const cuitInfo = cuit ? `${cuit.slice(0, 8)}/ ${cuit}` : '0/           0'
  return [
    ' ',
    client.nombre.slice(0, ce - cs).padEnd(ce - cs, ' '),
    client.nro,
    ' ',
    client.localidad.slice(0, le - ls).padEnd(le - ls, ' '),
    client.domicilio.slice(0, de - ds).padEnd(de - ds, ' '),
    ' *  ',
    cuitInfo,
  ].join('')
}

function renderComprobanteRow(row) {
  const moraMarker = row.isPag
    ? ' PAG'
    : `${row.flagged ? '*' : ' '}(${String(row.mora).padStart(3, '0')})`
  const ultpag = row.ultpag ? toDDMMAA(row.ultpag) : ''
  const vend = row.vendor != null ? String(row.vendor) : ''
  const brand = row.brand || UNKNOWN_BRAND
  return [
    moraMarker,
    ' ',
    toDDMMAA(row.vecmto),
    '  ',
    row.cbt,
    ' ',
    toDDMMAA(row.fecha),
    '     ',
    fmtAmountARS(row.importe).padStart(9),
    ' ',
    fmtAmountARS(row.pagos).padStart(9),
    ' ',
    fmtAmountARS(row.saldo).padStart(9),
    '   ',
    ultpag.padStart(6),
    '  ',
    vend,
    '  (',
    brand,
    ')',
  ].join('')
}

/**
 * Sintetiza un archivo GENVAL realista con el formato real (SICAR).
 * @param {object} [opts]
 * @param {number} [opts.seed]
 * @param {number} [opts.clientCount]
 * @param {string} [opts.refDate] ISO
 */
export function generateSampleFile(opts = {}) {
  const seed = opts.seed ?? 20260723
  const clientCount = opts.clientCount ?? 320
  const refDate = opts.refDate ?? '2026-07-23'
  const rng = mulberry32(seed)

  const clients = []
  for (let i = 0; i < clientCount; i += 1) {
    const loc = pick(rng, LOCALIDADES)
    const nombre = `${pick(rng, NAMES_A)}${rng() > 0.2 ? ' ' + pick(rng, NAMES_B) : ''}${rng() > 0.3 ? ' ' + randInt(rng, 1, 40) : ''}`.trim()
    clients.push({
      nro: String(10000 + i),
      nombre,
      localidad: loc.nombre,
      provincia: loc.provincia,
      domicilio: `${pick(rng, STREETS)} ${randInt(rng, 100, 2999)}`,
      vendor: pick(rng, [1, 3, 5, 6, 9, 10, 11, 15, 16, 17, 18, 21, 22, 23, 25, 26]),
      cuit: `${randInt(rng, 20, 34)}${String(randInt(rng, 10000000, 99999999)).slice(0, 8)}${randInt(rng, 0, 9)}`,
      ultpag: addDaysISO(refDate, -randInt(rng, 0, 260)),
      creditor: rng() < 0.03,
    })
  }

  const lines = []
  const [ry, rm, rd] = refDate.split('-')
  const fechaTitulo = `${rd}/${rm}/${ry.slice(2)}`
  lines.push('')
  lines.push(`260722       CLIENTES CON DEUDAS > A   1 DIAS DE ATRASO ${fechaTitulo}             1`)
  lines.push('             ========== (TODOS)       (Cat:TODAS)       ========')
  lines.push('')
  lines.push(' CLIENTE Ap y nombre  Nro.  Localidad               Domicilio')
  lines.push(' MORA  VECMTO   CPBT    FECHA     DATO1  CRDT3    DATO4  FP  DATOSI2 ULTPAG')
  lines.push('================================================================================')
  lines.push('===========================================================               ======')

  let cbtCounter = 80000000
  const MORAS = [1, 1, 2, 2, 3, 5, 8, 12, 18, 25, 30, 35, 42, 50, 58, 70, 85, 95, 105, 118, 128, 140, 160, 174, 190, 220, 260]
  let page = 0
  let lineNo = 0

  for (const client of clients) {
    lines.push(renderClientRow(client))
    lineNo += 1
    const nCbts = randInt(rng, 1, 5)
    for (let k = 0; k < nCbts; k += 1) {
      cbtCounter += 1
      let mora = pick(rng, MORAS)
      let isPag = false
      let flagged = false
      if (client.creditor && k === 0) {
        isPag = true
        mora = 0
      } else {
        flagged = mora > 120 && rng() < 0.55
      }
      const vecmto = addDaysISO(refDate, -mora)
      const fecha = addDaysISO(vecmto, -randInt(rng, 5, 30))
      const importeBase = pick(rng, [4500, 8900, 12400, 18750, 24600, 31800, 45200, 67000, 89000, 123000, 156000, 210000, 295000, 380000, 510000, 780000, 1200000])
      const importe = Math.round((importeBase * (0.85 + rng() * 0.5)) / 100) * 100
      const pagoRatio = rng()

      let pagos = 0
      let saldo = importe
      let ultpag = client.ultpag

      if (isPag) {
        pagos = importe + randInt(rng, 5000, 40000)
        saldo = importe - pagos
        ultpag = addDaysISO(refDate, -randInt(rng, 3, 40))
      } else if (pagoRatio < 0.45) {
        pagos = Math.round((importe * (0.1 + rng() * 0.9)) / 100) * 100
        saldo = importe - pagos
        if (pagos > 0) ultpag = addDaysISO(refDate, -randInt(rng, 2, mora + 10))
      }

      lines.push(
        renderComprobanteRow({
          isPag,
          flagged,
          mora,
          vecmto,
          fecha,
          cbt: String(cbtCounter),
          importe,
          pagos,
          saldo,
          ultpag,
          vendor: client.vendor,
          brand: pick(rng, BRAND_POOL),
          fp: pick(rng, FP_POOL),
        })
      )
      lineNo += 1

      if (lineNo % 92 === 0) {
        page += 1
        lines.push('')
        lines.push(`260722       CLIENTES CON DEUDAS > A   1 DIAS DE ATRASO ${fechaTitulo}             ${page + 1}`)
        lines.push('             ========== (TODOS)       (Cat:TODAS)       ========')
        lines.push('')
        lines.push(' CLIENTE Ap y nombre  Nro.  Localidad               Domicilio')
        lines.push(' MORA  VECMTO   CPBT    FECHA     DATO1  CRDT3    DATO4  FP  DATOSI2 ULTPAG')
        lines.push('================================================================================')
      }
    }
  }

  lines.push('')
  lines.push('================================================================================')
  lines.push(`10000/99990         Resumen de deudas de la S.H. a  ${fechaTitulo}`)
  lines.push('================================================================================')
  lines.push('*** FIN DE ARCHIVO ***')
  return lines.join('\n')
}

/**
 * Parsea el sample generado en un dataset tipado listo para métricas.
 */
export function generateDemoDataset(opts = {}) {
  const text = generateSampleFile(opts)
  const parsed = parseGenvalText(text)
  return { ...parsed, text }
}
