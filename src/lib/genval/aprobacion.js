import { moraVtoOf, pagoEstado } from './age.js'

/**
 * Análisis de Deuda por Mora en Cheques — lógica de negocio centralizada.
 *
 * IMPORTANTE: módulo 100% informativo. No habilita ni impide compras: evalúa
 * la cartera ya cargada en GENVAL 360° y devuelve el resultado comercial para
 * que Facturación tome la decisión.
 *
 * Modelo de datos disponible (sin campos nuevos):
 *  - "cheque"          = comprobante GENVAL (cbt = número de cheque)
 *  - "orden de compra" = número de cuenta del cliente (nro)
 *  - "estado del cheque" = se deriva de saldo / pagos / vencimiento
 *  - importe original (importe), cancelado (pagos), saldo pendiente (saldo)
 *
 * Regla fundamental: el porcentaje exigible se aplica sobre el total acumulado
 * de SALDOS PENDIENTES de todos los cheques del mismo segmento de mora, nunca
 * cheque por cheque. El importe cancelado computable es la suma de los pagos
 * de esos cheques pendientes.
 */

/** Segmentos exactos, sin superposición ni omisión de días. */
export const SEGMENTOS_MORA = [
  { key: 'no_vencido', label: 'No vencidos', min: null, max: 0, minPct: 0, color: '#2E9E6F' },
  { key: 's1', label: '1 a 30 días', min: 1, max: 30, minPct: 50, color: '#3ECF8E' },
  { key: 's2', label: '31 a 45 días', min: 31, max: 45, minPct: 70, color: '#C9A600' },
  { key: 's3', label: '46 a 60 días', min: 46, max: 60, minPct: 90, color: '#D97A06' },
  { key: 's4', label: 'Más de 60 días', min: 61, max: null, minPct: 100, color: '#CF3A54' },
]

export const UMBRALES_A = SEGMENTOS_MORA

export const RESULTADOS = {
  cumple: { key: 'cumple', etiqueta: 'Cumple', tono: 'green' },
  no_cumple: { key: 'no_cumple', etiqueta: 'No cumple', tono: 'red' },
  sin_deuda_vencida: { key: 'sin_deuda_vencida', etiqueta: 'Sin deuda vencida', tono: 'indigo' },
}

export function resultadoInfo(resultado) {
  return RESULTADOS[resultado] || RESULTADOS.sin_deuda_vencida
}

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100

/** Clasifica un número de días de mora en su segmento exacto. */
export function segmentoDe(dias) {
  const d = Math.round(Number(dias) || 0)
  return (
    SEGMENTOS_MORA.find((s) =>
      s.min == null ? d <= s.max : s.max == null ? d >= s.min : d >= s.min && d <= s.max
    ) || SEGMENTOS_MORA[SEGMENTOS_MORA.length - 1]
  )
}

function estadoCheque(row, diasMora) {
  if (row.saldo < -0.005) return 'Acreedor'
  if (pagoEstado(row) === 'pagado') return 'Pagado'
  return diasMora <= 0 ? 'No vencido' : 'Vencido'
}

/**
 * Convierte las filas GENVAL en "cheques" pendientes, deduplicando por
 * cuenta + comprobante + fecha para no contabilizar dos veces el mismo cheque.
 * Se excluyen los importes ya cancelados (saldo <= 0) y los saldos a favor.
 */
export function buildCheques(rows, refDate) {
  const vistos = new Set()
  const cheques = []

  for (const row of rows || []) {
    const key = `${row.nro || row.cliente || ''}|${row.cbt || ''}|${row.fecha || ''}`
    if (vistos.has(key)) continue
    vistos.add(key)

    // Solo deuda pendiente real: lo ya cancelado no entra en la evaluación.
    if (!(Number(row.saldo) > 0)) continue

    // Días de mora EXCLUSIVAMENTE desde el VENCIMIENTO del cheque. Se ignora
    // la columna MORA declarada por el archivo (puede estar calculada desde la
    // emisión). No intervienen la fecha de emisión ni la de la orden de compra.
    const mora = Math.round(moraVtoOf(row, refDate) || 0)
    const segmento = segmentoDe(mora)

    cheques.push({
      key,
      nro: String(row.nro || row.cliente || ''),
      cliente: row.cliente || '',
      cuit: row.cuit || '',
      localidad: row.localidad || '',
      vendor: row.vendor ?? null,
      marca: row.brand || '',
      cbt: row.cbt || '',
      orden: String(row.nro || ''),
      fecha: row.fecha || null,
      vecmto: row.vecmto || null,
      diasMora: mora < 0 ? 0 : mora,
      noVencido: mora <= 0,
      importe: round2(Math.abs(Number(row.importe) || 0)),
      pagos: round2(Math.abs(Number(row.pagos) || 0)),
      saldo: round2(Number(row.saldo)),
      segmento: segmento.key,
      segmentoLabel: segmento.label,
      estado: estadoCheque(row, mora),
    })
  }

  return cheques
}

/**
 * Consolida por segmento. La exigencia se calcula UNA SOLA VEZ sobre el total
 * de saldos pendientes del segmento, no por cheque individual.
 */
export function calcularSegmentos(cheques = []) {
  return SEGMENTOS_MORA.map((seg) => {
    const incluidos = cheques.filter((c) => c.segmento === seg.key)
    const deuda = round2(incluidos.reduce((a, c) => a + c.saldo, 0))
    const cancelado = round2(incluidos.reduce((a, c) => a + c.pagos, 0))
    const minimo = round2((deuda * seg.minPct) / 100)
    const diferencia = round2(Math.max(0, minimo - cancelado))
    const esVencido = seg.key !== 'no_vencido'

    return {
      key: seg.key,
      label: seg.label,
      color: seg.color,
      minPct: seg.minPct,
      cantidad: incluidos.length,
      deuda,
      cancelado,
      minimo,
      diferencia,
      pctCancelado: deuda > 0 ? round2((cancelado / deuda) * 100) : 0,
      cumple: !esVencido || diferencia === 0,
      esVencido,
      cheques: incluidos,
    }
  })
}

/** Clientes disponibles para el buscador, derivados de la cartera cargada. */
export function buildClientes(rows = []) {
  const map = new Map()
  for (const r of rows) {
    const nro = String(r.nro || r.cliente || '')
    if (!nro) continue
    if (!map.has(nro)) {
      map.set(nro, {
        nro,
        nombre: r.cliente || '',
        cuit: r.cuit || '',
        localidad: r.localidad || '',
        domicilio: r.domicilio || '',
        vendor: r.vendor ?? null,
      })
    }
  }
  return [...map.values()].sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), 'es'))
}

/**
 * Evaluación individual de un cliente: resumen general + segmentos + cheques.
 * @param {Array} rows filas GENVAL ya normalizadas
 * @param {string} refDate fecha de corte, consistente para toda la consulta
 * @param {string} nro número de cuenta del cliente seleccionado
 */
export function evaluarCliente(rows, refDate, nro) {
  if (!nro) return null
  const scoped = (rows || []).filter((r) => String(r.nro || r.cliente) === String(nro))
  if (!scoped.length) return null

  const cheques = buildCheques(scoped, refDate)
  const segmentos = calcularSegmentos(cheques)
  const vencidos = segmentos.filter((s) => s.esVencido && s.cantidad > 0)
  const incumplidos = vencidos.filter((s) => !s.cumple)
  const noVencidos = segmentos.find((s) => s.key === 'no_vencido')

  const resultado = !vencidos.length
    ? 'sin_deuda_vencida'
    : incumplidos.length
      ? 'no_cumple'
      : 'cumple'

  const motivos = incumplidos.map((s) => {
    const faltan = s.minimo - s.cancelado
    return `${s.label}: debe cancelar ${faltan.toLocaleString('es-AR', { maximumFractionDigits: 2 })} adicionales para alcanzar el ${s.minPct} % exigible.`
  })

  const first = scoped[0]
  return {
    nro: String(nro),
    cliente: first.cliente || '',
    cuit: first.cuit || '',
    localidad: first.localidad || '',
    domicilio: first.domicilio || '',
    vendor: first.vendor ?? null,
    cheques,
    segmentos,
    resultado,
    motivos,
    resumen: {
      totalCheques: cheques.length,
      deudaTotal: round2(cheques.reduce((a, c) => a + c.saldo, 0)),
      cantNoVencidos: noVencidos?.cantidad || 0,
      deudaNoVencida: noVencidos?.deuda || 0,
      deudaVencida: round2(vencidos.reduce((a, s) => a + s.deuda, 0)),
      segmentosIncumplidos: incumplidos.length,
      resultado,
    },
  }
}
