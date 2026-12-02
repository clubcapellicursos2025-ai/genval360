/**
 * Verificación de las reglas de "Análisis de Deuda por Mora en Cheques".
 * Ejecutar con: npm run check:aprobacion
 *
 * No necesita Supabase ni navegador: trabaja con filas GENVAL sintéticas.
 */
import {
  SEGMENTOS_MORA,
  segmentoDe,
  buildCheques,
  calcularSegmentos,
  buildClientes,
  evaluarCliente,
} from '../src/lib/genval/aprobacion.js'

let ok = 0
let fallos = 0

function check(nombre, condicion, detalle = '') {
  if (condicion) {
    ok += 1
    console.log(`  OK   ${nombre}`)
  } else {
    fallos += 1
    console.error(`  FAIL ${nombre}${detalle ? ` → ${detalle}` : ''}`)
  }
}

const REF = '2026-03-01'

function fechaMenosDias(iso, dias) {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - dias)
  return d.toISOString().slice(0, 10)
}

function fila(over = {}) {
  const importe = over.importe ?? 1000
  const pagos = over.pagos ?? 0
  const saldo = over.saldo ?? importe - pagos
  const dias = over.mora ?? 0
  return {
    nro: '1',
    cliente: 'CLIENTE TEST',
    cuit: '20123456789',
    localidad: 'CABA',
    domicilio: 'AV. TEST 123',
    vendor: 3,
    brand: 'KEYNORT',
    cbt: 'CH-001',
    fecha: '2026-01-01',
    vecmto: fechaMenosDias(REF, dias),
    importe,
    pagos,
    saldo,
    ...over,
  }
}

console.log('\n== Límites exactos de los segmentos ==')
{
  const casos = [
    [0, 'no_vencido'],
    [1, 's1'],
    [30, 's1'],
    [31, 's2'],
    [45, 's2'],
    [46, 's3'],
    [60, 's3'],
    [61, 's4'],
  ]
  for (const [dias, esperado] of casos) {
    check(`${dias} días → ${esperado}`, segmentoDe(dias).key === esperado, segmentoDe(dias).key)
  }
  check('la MORA declarada se ignora: manda el vencimiento',
    (() => {
      const c = buildCheques([fila({ cbt: 'CH-R', mora: 10, vecmto: fechaMenosDias(REF, 40), saldo: 100 })], REF)[0]
      return c.diasMora === 40 && c.segmento === 's2'
    })(),
    'se declararon 10 días pero venció hace 40')
}

console.log('\n== Regla fundamental: exigencia sobre el segmento acumulado ==')
{
  const filas = [
    fila({ cbt: 'CH-001', importe: 700000, pagos: 100000, saldo: 600000, mora: 31 }),
    fila({ cbt: 'CH-002', importe: 400000, pagos: 60000, saldo: 340000, mora: 38 }),
  ]
  const cheques = buildCheques(filas, REF)
  const seg = calcularSegmentos(cheques).find((s) => s.key === 's2')
  check('dos cheques del segmento (31-45)', seg.cantidad === 2, String(seg.cantidad))
  check('deuda acumulada del segmento = 940.000', seg.deuda === 940000, String(seg.deuda))
  check('mínimo exigible = 70 % de 940.000 = 658.000', seg.minimo === 658000, String(seg.minimo))
  check('cancelado computable = suma de pagos = 160.000', seg.cancelado === 160000, String(seg.cancelado))
  check('diferencia pendiente = 498.000', seg.diferencia === 498000, String(seg.diferencia))
  check('segmento no cumple', seg.cumple === false)
}
{
  const filas = [
    fila({ cbt: 'CH-003', importe: 700000, pagos: 300000, saldo: 400000, mora: 31 }),
    fila({ cbt: 'CH-004', importe: 600000, pagos: 200000, saldo: 400000, mora: 38 }),
  ]
  const seg = calcularSegmentos(buildCheques(filas, REF)).find((s) => s.key === 's2')
  check('ejemplo del requerimiento: deuda acumulada 800.000', seg.deuda === 800000, String(seg.deuda))
  check('ejemplo del requerimiento: mínimo 560.000 (70 %)', seg.minimo === 560000, String(seg.minimo))
  check('ejemplo del requerimiento: diferencia 60.000', seg.diferencia === 60000, String(seg.diferencia))
}
{
  const filas = [
    fila({ cbt: 'CH-005', importe: 700000, pagos: 400000, saldo: 300000, mora: 31 }),
    fila({ cbt: 'CH-006', importe: 600000, pagos: 300000, saldo: 300000, mora: 38 }),
  ]
  const seg = calcularSegmentos(buildCheques(filas, REF)).find((s) => s.key === 's2')
  check('cumple cuando el cancelado alcanza el mínimo', seg.cancelado >= seg.minimo && seg.cumple === true, JSON.stringify({ cancelado: seg.cancelado, minimo: seg.minimo, cumple: seg.cumple }))
}

console.log('\n== Saldos reales, deduplicación y no vencidos ==')
{
  const cheques = buildCheques(
    [
      fila({ cbt: 'PAGADO', importe: 1000, pagos: 1000, saldo: 0, mora: 10 }),
      fila({ cbt: 'ACREEDOR', importe: 1000, pagos: 1200, saldo: -200, mora: 10 }),
      fila({ cbt: 'DUP', importe: 1000, pagos: 500, saldo: 500, mora: 10 }),
      fila({ cbt: 'DUP', importe: 1000, pagos: 500, saldo: 500, mora: 10 }),
    ],
    REF
  )
  check('ya cancelados y acreedores no se contabilizan', cheques.every((c) => c.saldo > 0))
  check('un cheque repetido no se contabiliza dos veces', cheques.length === 1, String(cheques.length))
}
{
  const seg = calcularSegmentos(buildCheques([fila({ cbt: 'NV', importe: 1000, pagos: 200, saldo: 800, mora: -5 })], REF))
  const noVencido = seg.find((s) => s.key === 'no_vencido')
  check('cheques no vencidos se muestran aparte', noVencido.cantidad === 1)
  check('no vencidos no generan exigencia', noVencido.minimo === 0 && noVencido.esVencido === false)
  check('días de mora 0 para vencimiento futuro', noVencido.cheques[0].diasMora === 0)
}

console.log('\n== Cumplimiento comercial acumulativo ==')
{
  const ev = evaluarCliente(
    [
      fila({ cbt: 'A', importe: 1000, pagos: 500, saldo: 500, mora: 10 }),
      fila({ cbt: 'B', importe: 1000, pagos: 100, saldo: 900, mora: 40 }),
    ],
    REF,
    '1'
  )
  check('incumple si al menos un segmento no cumple', ev.resultado === 'no_cumple', ev.resultado)
  check('identifica el segmento afectado', ev.motivos.some((m) => m.includes('31 a 45 días')), ev.motivos.join(' | '))
  check('el mensaje informa el importe adicional', ev.motivos[0].includes('debe cancelar'))
}
{
  const ev = evaluarCliente(
    [
      fila({ cbt: 'A', importe: 1000, pagos: 500, saldo: 500, mora: 10 }),
      fila({ cbt: 'B', importe: 1000, pagos: 700, saldo: 300, mora: 40 }),
      fila({ cbt: 'C', importe: 1000, pagos: 900, saldo: 100, mora: 50 }),
      fila({ cbt: 'D', importe: 1000, pagos: 1000, saldo: 0, mora: 70 }),
    ],
    REF,
    '1'
  )
  check('cumple cuando todos los segmentos vencidos cumplen', ev.resultado === 'cumple', ev.resultado)
}
{
  const ev = evaluarCliente([fila({ cbt: 'NV', importe: 1000, pagos: 200, saldo: 800, mora: -5 })], REF, '1')
  check('sin deuda vencida', ev.resultado === 'sin_deuda_vencida', ev.resultado)
}

console.log('\n== Trazabilidad y buscador ==')
{
  const ev = evaluarCliente([fila({ cbt: 'CH-777', importe: 1000, pagos: 500, saldo: 500, mora: 10 })], REF, '1')
  check('nº de cheque mapeado desde CPBT', ev.cheques[0].cbt === 'CH-777')
  check('orden de compra mapeado desde la cuenta', ev.cheques[0].orden === '1')
  check('cliente y CUIT disponibles para el resumen', ev.cliente === 'CLIENTE TEST' && ev.cuit === '20123456789')
  const clientes = buildClientes([fila({ nro: '55', cliente: 'GALARZA ELBA', cuit: '23269316314' })])
  check('buscador expone nro, nombre y cuit', clientes[0].nro === '55' && clientes[0].nombre === 'GALARZA ELBA' && clientes[0].cuit === '23269316314')
}
check('los porcentajes exigibles quedan parametrizados', SEGMENTOS_MORA.map((s) => s.minPct).join(',') === '0,50,70,90,100')

console.log(`\nResultado: ${ok} correctas, ${fallos} fallidas.\n`)
process.exit(fallos === 0 ? 0 : 1)
