export const BRANDS = {
  KEYNORT: 'Keynort',
  WELLA: 'Wella',
  'L\'OREAL': 'L\'Oréal',
  LOREAL: 'L\'Oréal',
  FULLSTO: 'Fullsto',
  FARMAVI: 'Farmavi',
  SOW: 'SOW',
}

export const BRAND_KEYS = Object.keys(BRANDS)

export const UNKNOWN_BRAND = 'UNKNOWN'

export const MAX_VENDOR = 26

export const AGING_BUCKETS = [
  { key: 'al_dia', label: 'Al día', min: null, max: 0, color: '#2E9E6F', order: 0 },
  { key: 'h30', label: 'H/30', min: 1, max: 30, color: '#3ECF8E', order: 1 },
  { key: '31_60', label: '31/60', min: 31, max: 60, color: '#C9A600', order: 2 },
  { key: '61_90', label: '61/90', min: 61, max: 90, color: '#D97A06', order: 3 },
  { key: '91_120', label: '91/120', min: 91, max: 120, color: '#D95F1E', order: 4 },
  { key: '120_150', label: '120/150', min: 121, max: 150, color: '#CF3A54', order: 5 },
  { key: '150_mas', label: '+150', min: 151, max: null, color: '#8E1F35', order: 6 },
]

export const CRITICAL_BUCKET_KEYS = ['91_120', '120_150', '150_mas']

export const BUCKET_KEYS = AGING_BUCKETS.map((b) => b.key)

export const CREDITOR_KEY = 'acreedor'

export const CREDITOR_COLOR = '#9BAEA4'

export const RISK_SEGMENTS = [
  { key: 'al_dia', label: 'Clientes al día', color: '#2E9E6F' },
  { key: 'moroso_ocasional', label: 'Morosos ocasionales', color: '#D97A06' },
  { key: 'incobrable', label: 'Incobrables crónicos', color: '#CF3A54' },
  { key: 'acreedor', label: 'Cuentas acreedoras (NC)', color: '#9BAEA4' },
]

export const BRAND_COLORS = [
  '#21815F',
  '#0EA5E9',
  '#8B5CF6',
  '#14B8A6',
  '#D97A06',
  '#94A3B8',
]

export const CHART_COLORS = {
  emisiones: '#D97A06',
  recuperos: '#2E9E6F',
  saldoNeto: '#166A4E',
}

export const VENDOR_NAMES = [
  'VEND 1',
  'VEND 2',
  'VEND 3',
  'VEND 4',
  'VEND 5',
  'VEND 6',
  'VEND 7',
  'VEND 8',
  'VEND 9',
  'VEND 10',
  'VEND 11',
  'VEND 12',
  'VEND 13',
  'VEND 14',
  'VEND 15',
  'VEND 16',
  'VEND 17',
  'VEND 18',
  'VEND 19',
  'VEND 20',
  'VEND 21',
  'VEND 22',
  'VEND 23',
  'VEND 24',
  'VEND 25',
  'VEND 26',
]

/**
 * Layout real del archivo GENVAL (formato SICAR).
 *
 * Fila de cliente (cabecera de cuenta):
 *   [1,22) CLIENTE | [22,27) Nro. | [28,52) LOCALIDAD | [52,82) DOMICILIO | [82+] CUIT
 *
 * Fila de comprobante:
 *   [0,6)  marcador MORA  -> `*(NNN)` | ` (NNN)` | ` PAG`
 *   [7,13) VECMTO (DDMMYY) | [15,23) CPBT | [24,30) FECHA
 *   luego DATO1 / CRDT3 / DATO4 (montos ARS separados por espacios)
 *   cola: ULTPAG(5-6) VEND(1-2) (MARCA)
 */
export const CLIENT_LAYOUT = {
  cliente: [1, 22],
  nro: [22, 27],
  localidad: [28, 52],
  domicilio: [52, 82],
}

export const COMPROBANTE_LAYOUT = {
  vecmto: [7, 13],
  cbt: [15, 23],
  fecha: [24, 30],
}

export const COMPROBANTE_RE = /^[ *]*(?:\((\d+)\)|(PAG))\s+(\d{6})\s+([A-Z0-9\-]+)\s+(\d{6})\s+([^ ]+)\s+([^ ]+)\s+([^ ]+)(.*)$/

export const TAIL_RE = /^(\d{5,6})?\s*(\d{1,2})?\s*(?:\(([^)]*)\))?\s*$/

export const TITLE_DATE_RE = /(\d{2})[/\-.](\d{2})[/\-.](\d{2,4})/
