const DELIMITERS = [';', '\t', '|', ',']

const HEADER_MAP_VEND = {
  codigo: ['codigo', 'cod', 'vend', 'vendedor', 'id'],
  apellido: ['apellido', 'ape', 'apellidos'],
  nombre: ['nombre', 'nombres', 'razon', 'razon social'],
  dni: ['dni', 'documento', 'doc'],
  email: ['email', 'correo', 'mail'],
  telefono: ['telefono', 'tel', 'cel', 'movil', 'celular', 'contacto'],
  zona: ['zona', 'region', 'provincia', 'sucursal'],
  activo: ['activo', 'estado', 'baja'],
}

const HEADER_MAP_CLI = {
  nro: ['nro', 'numero', 'cliente', 'codigo', 'cod', 'id'],
  nombre: ['nombre', 'razon', 'razon social', 'apellido y nombre', 'apellido'],
  cuit: ['cuit', 'cuil', 'documento'],
  localidad: ['localidad', 'ciudad', 'poblacion', 'partido'],
  domicilio: ['domicilio', 'direccion', 'direccion completa', 'calle', 'dom'],
  telefono: ['telefono', 'tel', 'cel', 'movil', 'celular'],
  email: ['email', 'correo', 'mail'],
  zona: ['zona', 'region', 'provincia'],
  vendedor: ['vendedor', 'vend', 'vendedor id', 'codigo vendedor'],
}

const norm = (s) =>
  String(s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '')
    .trim()

function detectDelimiter(lines) {
  const sample = lines.filter((l) => l.trim()).slice(0, 8)
  let best = { d: null, n: 0 }
  for (const d of DELIMITERS) {
    let n = 0
    for (const line of sample) n += line.split(d).length - 1
    if (n > best.n) best = { d, n }
  }
  return best.d || ' '
}

function splitCells(line, delim) {
  const parts = delim === ' ' ? line.trim().split(/\s+/) : line.split(delim)
  return parts.map((p) => String(p).replace(/^["']|["']$/g, '').trim())
}

function looksLikeSeparator(line) {
  return /^[\s\-=_*+]{3,}$/.test(line) && !/[A-Za-z0-9]/.test(line.replace(/[=\-_*+]/g, ''))
}

function isHeaderRow(cells, headerMap) {
  return cells.some((c) => {
    const n = norm(c)
    return n.length >= 2 && Object.values(headerMap).some((keys) => keys.includes(n))
  })
}

function mapColumns(cells, headerMap) {
  const map = {}
  for (const [field, keys] of Object.entries(headerMap)) {
    const idx = cells.findIndex((c) => keys.includes(norm(c)))
    if (idx !== -1) map[field] = idx
  }
  return map
}

function get(cells, map, field, fallback = null) {
  const idx = map[field]
  if (idx == null || idx < 0) return fallback
  return cells[idx]
}

const cleanNum = (s) => String(s ?? '').replace(/[^\d]/g, '')

function isEmail(s) {
  return /@/.test(String(s ?? ''))
}

function isDniLike(s) {
  const d = cleanNum(s)
  return d.length >= 7 && d.length <= 8
}

function isCuitLike(s) {
  const d = cleanNum(s)
  return d.length === 11
}

function isPhoneLike(s) {
  const d = cleanNum(s)
  return d.length >= 7 && d.length <= 13
}

function isInt(s) {
  return /^\d+$/.test(String(s ?? '').trim())
}

function fillNameFields(row, nameParts) {
  if (nameParts.length >= 2) {
    row.apellido = nameParts[0]
    row.nombre = nameParts.slice(1).join(' ')
  } else if (nameParts.length === 1) {
    row.apellido = ''
    row.nombre = nameParts[0]
  }
}

function parseRowVend(cells, map) {
  const row = { codigo: null, apellido: '', nombre: '', dni: '', email: '', telefono: '', zona: '', activo: true }

  const hasHeaderMap = map && Object.keys(map).length > 0
  if (hasHeaderMap) {
    row.codigo = parseInt(cleanNum(get(cells, map, 'codigo') || ''), 10) || null
    row.apellido = get(cells, map, 'apellido') || ''
    row.nombre = get(cells, map, 'nombre') || ''
    row.dni = cleanNum(get(cells, map, 'dni') || '')
    row.email = get(cells, map, 'email') || ''
    row.telefono = cleanNum(get(cells, map, 'telefono') || '')
    row.zona = get(cells, map, 'zona') || ''
    const act = norm(get(cells, map, 'activo') || '')
    row.activo = act === '' || act === '1' || act === 'si' || act === 's' || act === 'activo'
  } else {
    if (!cells.length) return null
    row.codigo = isInt(cells[0]) ? parseInt(cells[0], 10) : null
    if (row.codigo == null) return null
    const nameParts = []
    for (let i = 1; i < cells.length; i += 1) {
      const c = cells[i]
      if (isDniLike(c) && !row.dni) row.dni = cleanNum(c)
      else if (isEmail(c) && !row.email) row.email = c
      else if (isPhoneLike(c) && !row.dni && !row.telefono && !isDniLike(c)) row.telefono = cleanNum(c)
      else if (/[a-zA-ZÀ-ÿ]/.test(c) && c.trim()) nameParts.push(c.trim())
    }
    fillNameFields(row, nameParts)
  }
  if (row.codigo == null) return null
  return row
}

function parseRowCli(cells, map) {
  const row = { nro: '', nombre: '', cuit: '', localidad: '', domicilio: '', telefono: '', email: '', zona: '', vendedor: null }

  const hasHeaderMap = map && Object.keys(map).length > 0
  if (hasHeaderMap) {
    row.nro = (get(cells, map, 'nro') || '').trim()
    row.nombre = get(cells, map, 'nombre') || ''
    row.cuit = cleanNum(get(cells, map, 'cuit') || '')
    row.localidad = get(cells, map, 'localidad') || ''
    row.domicilio = get(cells, map, 'domicilio') || ''
    row.telefono = cleanNum(get(cells, map, 'telefono') || '')
    row.email = get(cells, map, 'email') || ''
    row.zona = get(cells, map, 'zona') || ''
    const v = cleanNum(get(cells, map, 'vendedor') || '')
    row.vendedor = v ? parseInt(v, 10) : null
  } else {
    if (!cells.length) return null
    row.nro = (cells[0] || '').trim()
    if (!isInt(row.nro)) return null
    const letters = []
    const digits = []
    for (let i = 1; i < cells.length; i += 1) {
      const c = cells[i]
      if (isEmail(c)) row.email = c
      else if (isCuitLike(c) && !row.cuit) row.cuit = cleanNum(c)
      else if (isPhoneLike(c) && !row.telefono) row.telefono = cleanNum(c)
      else if (/^\d+$/.test(c.trim()) && !row.vendedor) {
        const n = parseInt(c, 10)
        if (n >= 1 && n <= 99 && n.toString() !== row.nro) row.vendedor = n
      } else if (/[a-zA-ZÀ-ÿ]/.test(c) && c.trim()) letters.push(c.trim())
    }
    if (letters.length) {
      row.nombre = letters.shift()
      if (letters.length) row.localidad = letters.shift()
      if (letters.length) row.domicilio = letters.join(' ')
    }
  }
  if (!row.nro) return null
  return row
}

/**
 * Parsea una lista de vendedores (txt/csv delimitado).
 * Columnas esperadas (con o sin cabecera): codigo;apellido;nombre;dni;email;telefono;zona;activo
 * @returns {{ rows: Array, skipped: number, headerDetected: boolean, map: object }}
 */
export function parseVendedoresText(text) {
  const lines = String(text).split(/\r?\n/)
  const delim = detectDelimiter(lines)
  const data = lines.filter((l) => l.trim() && !looksLikeSeparator(l)).map((l) => splitCells(l, delim))

  let start = 0
  let headerDetected = false
  let map = {}
  if (data.length && isHeaderRow(data[0], HEADER_MAP_VEND)) {
    headerDetected = true
    map = mapColumns(data[0], HEADER_MAP_VEND)
    start = 1
  }

  const rows = []
  let skipped = 0
  const errors = []
  for (let i = start; i < data.length; i += 1) {
    const cells = headerDetected ? data[i] : data[i].filter((c) => c !== '')
    if (!cells.length) continue
    try {
      const row = parseRowVend(cells, headerDetected ? map : null)
      if (!row) {
        skipped += 1
        errors.push(`línea ${i + 1}: no se pudo identificar el código de vendedor`)
      } else {
        rows.push(row)
      }
    } catch (e) {
      skipped += 1
    }
  }
  return { rows, skipped, errors: errors.slice(0, 10), headerDetected, delim, map }
}

/**
 * Parsea una lista de clientes (txt/csv delimitado).
 * Columnas esperadas (con o sin cabecera): nro;nombre;cuit;localidad;domicilio;telefono;email;zona;vendedor
 * @returns {{ rows: Array, skipped: number, headerDetected: boolean, map: object }}
 */
export function parseClientesText(text) {
  const lines = String(text).split(/\r?\n/)
  const delim = detectDelimiter(lines)
  const data = lines.filter((l) => l.trim() && !looksLikeSeparator(l)).map((l) => splitCells(l, delim))

  let start = 0
  let headerDetected = false
  let map = {}
  if (data.length && isHeaderRow(data[0], HEADER_MAP_CLI)) {
    headerDetected = true
    map = mapColumns(data[0], HEADER_MAP_CLI)
    start = 1
  }

  const rows = []
  let skipped = 0
  const errors = []
  for (let i = start; i < data.length; i += 1) {
    const cells = headerDetected ? data[i] : data[i].filter((c) => c !== '')
    if (!cells.length) continue
    try {
      const row = parseRowCli(cells, headerDetected ? map : null)
      if (!row) {
        skipped += 1
        errors.push(`línea ${i + 1}: no se pudo identificar el número de cliente`)
      } else {
        rows.push(row)
      }
    } catch (e) {
      skipped += 1
    }
  }
  return { rows, skipped, errors: errors.slice(0, 10), headerDetected, delim, map }
}

export function vendedorTemplate() {
  return ['codigo;apellido;nombre;dni;email;telefono;zona;activo', '1;GOMEZ;JUAN CARLOS;27123456;jgomez@mail.com;3815551234;TUCUMAN;SI'].join('\n')
}

export function clienteTemplate() {
  return ['nro;nombre;cuit;localidad;domicilio;telefono;email;zona;vendedor', '10013;GALARZA ELBA;23269316314;S.M. TUCUMAN;MONTEAGUDO 1639;3814220000;;TUCUMAN;5'].join('\n')
}

export function templateFileName(kind) {
  return kind === 'vendedores' ? 'plantilla_vendedores.txt' : 'plantilla_clientes.txt'
}
