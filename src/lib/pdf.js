import { jsPDF } from 'jspdf'
import autoTableModule from 'jspdf-autotable'
import { AGING_BUCKETS } from './genval/schema.js'
import { bucketOf, moraOf } from './genval/age.js'
import { computePortfolio } from './genval/metrics.js'
import { fmtMoney, fmtDate, fmtInt } from './format.js'

const autoTable = typeof autoTableModule === 'function' ? autoTableModule : autoTableModule.default

const BRAND_COLORS = {
  KEYNORT: '#6366f1',
  WELLA: '#f43f5e',
  "L'OREAL": '#0ea5e9',
  FULLSTO: '#f59e0b',
  FARMAVI: '#10b981',
  SOW: '#8b5cf6',
}

/**
 * Hoja de Ruta de Cobranza Semanal.
 * @param {object} opts
 * @param {Array} opts.rows  filas GENVAL del vendedor
 * @param {string} opts.refDate
 * @param {number|null} opts.vendor
 * @param {string} opts.fechaReporte ISO
 * @param {boolean} opts.soloVencido solo saldo vencido
 */
export function buildHojaDeRutaPdf({ rows, refDate, vendor = null, fechaReporte = null, soloVencido = false }) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const pageW = doc.internal.pageSize.getWidth()
  const margin = 14

  let source = rows
  if (soloVencido) source = rows.filter((r) => moraOf(r.vecmto, refDate) > 0)
  const body = source
    .map((r) => {
      const mora = moraOf(r.vecmto, refDate)
      return {
        cliente: r.cliente,
        nro: r.nro,
        localidad: r.localidad,
        cbt: r.cbt,
        marca: r.brand,
        vecmto: r.vecmto ? fmtDate(r.vecmto) : '—',
        mora: Math.max(0, mora),
        importe: r.importe,
        pagos: r.pagos,
        saldo: r.saldo,
        bucket: bucketOf(mora),
      }
    })
    .sort((a, b) => b.mora - a.mora || b.saldo - a.saldo)

  const portfolio = computePortfolio(source, refDate)

  const bucketRow = (key) => {
    const b = AGING_BUCKETS.find((x) => x.key === key)
    const v = portfolio.buckets[key] || 0
    return v > 0 ? [[b?.label || key, fmtMoney(v)]] : []
  }

  const brand = vendor == null ? 'CARTERA GLOBAL' : `VEND ${vendor}`

  // ----- Encabezado
  doc.setFillColor(11, 16, 32)
  doc.rect(0, 0, pageW, 30, 'F')
  doc.setFillColor(99, 102, 241)
  doc.rect(0, 30, pageW, 1.2, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.text('GENVAL 360°', margin, 13)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(199, 210, 254)
  doc.text('CRM & Audit Dashboard · Hoja de Ruta de Cobranza', margin, 19)
  doc.text(`Fecha de corte: ${fechaReporte ? fmtDate(fechaReporte) : fmtDate(refDate)}`, pageW - margin, 19, { align: 'right' })

  doc.setTextColor(30, 41, 59)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.text(`Hoja de Ruta Semanal · ${brand}`, margin, 40)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(100, 116, 139)
  doc.text(
    `${fmtInt(body.length)} comprobantes · ${body.length ? new Set(body.map((b) => b.nro)).size : 0} clientes · Deuda bruta ${fmtMoney(portfolio.totalBruto)} · Neto real ${fmtMoney(portfolio.netoReal)}`,
    margin,
    45
  )

  // ----- Resumen de aging
  const agingRows = []
  for (const b of AGING_BUCKETS) {
    const r = bucketRow(b.key)
    if (r.length) agingRows.push(r[0])
  }
  if (portfolio.acreedor > 0) agingRows.push(['Saldos a favor (NC)', fmtMoney(portfolio.acreedor)])

  autoTable(doc, {
    startY: 50,
    margin: { left: margin, right: margin },
    head: [['Rango de antigüedad', 'Saldo']],
    body: agingRows,
    theme: 'striped',
    headStyles: { fillColor: [99, 102, 241] },
    styles: { fontSize: 8.5, cellPadding: 1.8 },
    columnStyles: { 1: { halign: 'right' } },
  })

  // ----- Detalle
  let lastY = Math.max(doc.lastAutoTable.finalY + 8, 58)

  const brandGroups = [...new Set(body.map((b) => b.marca))].sort()
  for (const marca of brandGroups) {
    const group = body.filter((b) => b.marca === marca)
    const color = BRAND_COLORS[marca] || '#94a3b8'
    autoTable(doc, {
      startY: lastY,
      margin: { left: margin, right: margin },
      head: [
        ['Cliente', 'Nro.', 'Localidad', 'CPBT', 'Venc.', 'Mora', 'Importe', 'Pagos', 'Saldo'],
      ],
      body: group.map((b) => [
        b.cliente,
        b.nro,
        b.localidad,
        b.cbt,
        b.vecmto,
        `${fmtInt(b.mora)} d`,
        fmtMoney(b.importe),
        fmtMoney(b.pagos),
        fmtMoney(b.saldo),
      ]),
      theme: 'grid',
      headStyles: { fillColor: [30, 41, 59] },
      willDrawCell: (data) => {
        if (data.section === 'head') return
        const idx = data.column.index
        if (idx >= 6) data.cell.styles.halign = 'right'
        if (idx === 8) {
          data.cell.styles.textColor =
            typeof body[data.row.index]?.saldo === 'number' && body[data.row.index].saldo < 0 ? [16, 185, 129] : [190, 18, 60]
          data.cell.styles.fontStyle = 'bold'
        }
      },
      foot: [
        [
          { content: `Total ${marca}`, colSpan: 5 },
          '',
          '',
          '',
          fmtMoney(group.reduce((a, b) => a + b.importe, 0)),
          fmtMoney(group.reduce((a, b) => a + b.pagos, 0)),
          { content: fmtMoney(group.reduce((a, b) => a + b.saldo, 0)), styles: { fontStyle: 'bold' } },
        ],
      ],
      footStyles: { fillColor: [226, 232, 240], textColor: [15, 23, 42], fontStyle: 'bold' },
      styles: { fontSize: 8, cellPadding: 1.6 },
      columnStyles: {
        6: { halign: 'right' },
        7: { halign: 'right' },
        8: { halign: 'right' },
      },
    })
    lastY = doc.lastAutoTable.finalY + 6

    if (lastY > 265) {
      doc.addPage()
      lastY = 14
    }
  }

  // ----- Cierre / firmas
  autoTable(doc, {
    startY: lastY,
    margin: { left: margin, right: margin },
    body: [
      [
        {
          content:
            `TOTAL GENERAL: ${fmtMoney(portfolio.totalBruto)} bruto · ${fmtMoney(portfolio.netoReal)} neto a cobrar · ${fmtMoney(portfolio.acreedor)} en saldos a favor`,
          colSpan: 9,
        },
      ],
      [
        {
          content: '',
          colSpan: 9,
        },
      ],
    ],
    theme: 'plain',
    styles: { fontSize: 9, fontStyle: 'bold' },
  })

  const y = Math.max(doc.lastAutoTable.finalY + 10, 200)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(100, 116, 139)
  doc.text('Confirmado por el vendedor:', margin, y)
  doc.text('Aprobado por Gerencia de Crédito:', margin, y + 20)
  doc.setDrawColor(148, 163, 184)
  doc.line(margin + 52, y, margin + 100, y)
  doc.line(margin + 52, y + 20, margin + 100, y + 20)
  doc.setFontSize(7)
  doc.setTextColor(148, 163, 184)
  doc.text('GENVAL 360° · Los saldos negativos corresponden a notas de crédito/anticipos por imputar.', margin, 287)

  const safeName = (vendor != null ? `VEND_${vendor}` : 'CARTERA_GLOBAL').replace(/\s+/g, '_')
  doc.save(`Hoja_de_Ruta_${safeName}_${fechaReporte || refDate}.pdf`)
}

export function buildResumenPdf({ rows, refDate }) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const pageW = doc.internal.pageSize.getWidth()
  const margin = 14
  const portfolio = computePortfolio(rows, refDate)

  doc.setFillColor(11, 16, 32)
  doc.rect(0, 0, pageW, 30, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.text('GENVAL 360°', margin, 13)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(199, 210, 254)
  doc.text('Resumen Ejecutivo de Cartera · Fecha de corte ' + fmtDate(refDate), margin, 19)

  doc.setTextColor(30, 41, 59)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.text('Indicadores globales', margin, 40)

  autoTable(doc, {
    startY: 44,
    margin: { left: margin, right: margin },
    head: [['Indicador', 'Valor']],
    body: [
      ['Deuda Total Activa (bruta)', fmtMoney(portfolio.totalBruto)],
      ['Saldos a favor / acreedores', fmtMoney(portfolio.acreedor)],
      ['Neto Real a cobrar', fmtMoney(portfolio.netoReal)],
      ['Emitido histórico', fmtMoney(portfolio.emitido)],
      ['Cobrado histórico', fmtMoney(portfolio.cobrado)],
      ['% Cobrado vs. Emitido', `${portfolio.pctCobrado.toLocaleString('es-AR', { maximumFractionDigits: 1 })}%`],
      ['Morosidad crítica (>90 días)', `${portfolio.morosidadCriticaPct.toLocaleString('es-AR', { maximumFractionDigits: 1 })}%`],
      ['Ticket promedio de atraso (desde vto.)', `${fmtInt(Math.round(portfolio.ticketPromedio))} días`],
      ['Antigüedad promedio (desde venta)', `${fmtInt(Math.round(portfolio.ticketPromedioVenta))} días`],
      ['Cuentas activas', fmtInt(portfolio.cuentas)],
      ['Comprobantes', fmtInt(portfolio.totalComprobantes)],
    ],
    theme: 'striped',
    headStyles: { fillColor: [99, 102, 241] },
    styles: { fontSize: 9, cellPadding: 2.2 },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
  })

  const agingRows = AGING_BUCKETS.map((b) => [b.label, fmtMoney(portfolio.buckets[b.key] || 0)])
  if (portfolio.acreedor > 0) agingRows.push(['Acreedores', fmtMoney(portfolio.acreedor)])
  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 8,
    margin: { left: margin, right: margin },
    head: [['Aging of Debt · Desde vencimiento', 'Saldo']],
    body: agingRows,
    theme: 'striped',
    headStyles: { fillColor: [30, 41, 59] },
    styles: { fontSize: 9, cellPadding: 2.2 },
    columnStyles: { 1: { halign: 'right' } },
  })

  const agingVentaRows = AGING_BUCKETS.map((b) => [b.label, fmtMoney(portfolio.bucketsVenta[b.key] || 0)])
  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 8,
    margin: { left: margin, right: margin },
    head: [['Antigüedad desde la venta (emisión)', 'Saldo']],
    body: agingVentaRows,
    theme: 'striped',
    headStyles: { fillColor: [30, 41, 59] },
    styles: { fontSize: 9, cellPadding: 2.2 },
    columnStyles: { 1: { halign: 'right' } },
  })

  doc.save(`Resumen_Cartera_${refDate}.pdf`)
}

/**
 * Reporte dinámico de ventas y deuda por vendedor (uno, varios o todos).
 * @param {object} opts { rows, refDate, vendors (vendorSummary[]), scopeLabel, fechaReporte }
 */
export function buildReporteVendedoresPdf({ rows, refDate, vendors = [], scopeLabel = 'TODOS LOS VENDEDORES', fechaReporte = null }) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const pageW = doc.internal.pageSize.getWidth()
  const margin = 14

  const tot = {
    clientes: new Set(),
    cbts: rows.length,
    importe: rows.reduce((a, r) => a + r.importe, 0),
    pagos: rows.reduce((a, r) => a + r.pagos, 0),
    saldo: rows.reduce((a, r) => a + r.saldo, 0),
  }
  rows.forEach((r) => tot.clientes.add(r.nro || r.cliente))
  tot.clientes = tot.clientes.size

  doc.setFillColor(11, 16, 32)
  doc.rect(0, 0, pageW, 30, 'F')
  doc.setFillColor(99, 102, 241)
  doc.rect(0, 30, pageW, 1.2, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.text('GENVAL 360°', margin, 13)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(199, 210, 254)
  doc.text('Reporte Dinámico de Ventas y Deuda por Vendedor', margin, 19)
  doc.text(`Fecha de corte: ${fechaReporte ? fmtDate(fechaReporte) : fmtDate(refDate)}`, pageW - margin, 19, { align: 'right' })

  doc.setTextColor(30, 41, 59)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.text(scopeLabel, margin, 40)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(100, 116, 139)
  doc.text(
    `${fmtInt(rows.length)} facturas · ${fmtInt(tot.clientes)} clientes · Vendido ${fmtMoney(tot.importe)} · Cobrado ${fmtMoney(tot.pagos)} · Deuda en calle ${fmtMoney(tot.saldo)}`,
    margin,
    45
  )

  autoTable(doc, {
    startY: 50,
    margin: { left: margin, right: margin },
    head: [['VEND', 'Cliente(s)', 'Fact.', 'Vendido', 'Cobrado', 'Deuda en calle', 'Mora media', '% Cobro']],
    body: vendors.map((v) => [
      v.vendor == null ? 'SIN' : `VEND ${v.vendor}`,
      fmtInt(v.clientes),
      fmtInt(v.cbts),
      fmtMoney(v.importe),
      fmtMoney(v.pagos),
      fmtMoney(v.saldo),
      `${fmtInt(Math.round(v.moraMedia))} d`,
      `${v.cobranzaPct.toLocaleString('es-AR', { maximumFractionDigits: 1 })}%`,
    ]),
    foot: [
      [
        'TOTAL',
        fmtInt(tot.clientes),
        fmtInt(tot.cbts),
        fmtMoney(tot.importe),
        fmtMoney(tot.pagos),
        { content: fmtMoney(tot.saldo), styles: { fontStyle: 'bold' } },
        '',
        '',
      ],
    ],
    theme: 'striped',
    headStyles: { fillColor: [99, 102, 241] },
    footStyles: { fillColor: [226, 232, 240], textColor: [15, 23, 42], fontStyle: 'bold' },
    styles: { fontSize: 8.5, cellPadding: 1.8 },
    columnStyles: { 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' }, 6: { halign: 'right' }, 7: { halign: 'right' } },
  })

  let lastY = Math.max(doc.lastAutoTable.finalY + 8, 58)

  const groups = vendors.map((v) => ({
    vendor: v.vendor,
    rows: rows.filter((r) => (r.vendor ?? 'SIN') === (v.vendor ?? 'SIN')),
  })).filter((g) => g.rows.length)

  for (const g of groups) {
    const title = g.vendor == null ? 'SIN VENDEDOR' : `VEND ${g.vendor}`
    if (lastY > 255) {
      doc.addPage()
      lastY = 14
    }
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.setTextColor(30, 41, 59)
    doc.text(`${title} · ${fmtInt(g.rows.length)} facturas · Deuda en calle ${fmtMoney(g.rows.reduce((a, r) => a + r.saldo, 0))}`, margin, lastY)
    lastY += 4

    const body = g.rows
      .map((r) => ({
        cliente: r.cliente,
        nro: r.nro,
        localidad: r.localidad,
        cbt: r.cbt,
        marca: r.brand,
        vecmto: r.vecmto ? fmtDate(r.vecmto) : '—',
        mora: Math.max(0, moraOf(r.vecmto, refDate)),
        importe: r.importe,
        pagos: r.pagos,
        saldo: r.saldo,
      }))
      .sort((a, b) => b.mora - a.mora || b.saldo - a.saldo)

    autoTable(doc, {
      startY: lastY,
      margin: { left: margin, right: margin },
      head: [['Cliente', 'Nro.', 'Localidad', 'CPBT', 'Venc.', 'Mora', 'Importe', 'Pagos', 'Saldo']],
      body: body.map((b) => [b.cliente, b.nro, b.localidad, b.cbt, b.vecmto, `${fmtInt(b.mora)} d`, fmtMoney(b.importe), fmtMoney(b.pagos), fmtMoney(b.saldo)]),
      theme: 'grid',
      headStyles: { fillColor: [30, 41, 59] },
      willDrawCell: (data) => {
        if (data.section === 'head') return
        const idx = data.column.index
        if (idx >= 6) data.cell.styles.halign = 'right'
      },
      foot: [
        [
          { content: `Total ${title}`, colSpan: 5 },
          '',
          '',
          fmtMoney(body.reduce((a, b) => a + b.importe, 0)),
          fmtMoney(body.reduce((a, b) => a + b.pagos, 0)),
          { content: fmtMoney(body.reduce((a, b) => a + b.saldo, 0)), styles: { fontStyle: 'bold' } },
        ],
      ],
      footStyles: { fillColor: [226, 232, 240], textColor: [15, 23, 42], fontStyle: 'bold' },
      styles: { fontSize: 8, cellPadding: 1.6 },
      columnStyles: { 6: { halign: 'right' }, 7: { halign: 'right' }, 8: { halign: 'right' } },
    })
    lastY = doc.lastAutoTable.finalY + 6
  }

  doc.setFontSize(7)
  doc.setTextColor(148, 163, 184)
  doc.text('GENVAL 360° · Los saldos negativos corresponden a notas de crédito/anticipos por imputar.', margin, 287)

  const safe = scopeLabel.replace(/[^\w]+/g, '_').slice(0, 40)
  doc.save(`Reporte_Ventas_${safe}_${fechaReporte || refDate}.pdf`)
}

function header(doc, pageW, margin, title, sub, fecha) {
  doc.setFillColor(11, 16, 32)
  doc.rect(0, 0, pageW, 30, 'F')
  doc.setFillColor(99, 102, 241)
  doc.rect(0, 30, pageW, 1.2, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.text('GENVAL 360°', margin, 13)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(199, 210, 254)
  doc.text(sub, margin, 19)
  doc.text(`Fecha de corte: ${fmtDate(fecha)}`, pageW - margin, 19, { align: 'right' })
  doc.setTextColor(30, 41, 59)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.text(title, margin, 40)
}

function footer(doc, margin) {
  doc.setFontSize(7)
  doc.setTextColor(148, 163, 184)
  doc.text('GENVAL 360° · Los saldos negativos corresponden a notas de crédito/anticipos por imputar.', margin, 287)
}

/**
 * Plan de Cobranza por Vendedor — el reporte central para salir a cobrar.
 * Por vendedor: lista de clientes con deuda vencida priorizada por mora + saldo,
 * con % cobrado y días sin pago.
 */
export function buildPlanCobranzaPdf({ rows, refDate, plan = [], fechaReporte = null }) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const pageW = doc.internal.pageSize.getWidth()
  const margin = 14

  header(doc, pageW, margin, 'Plan de Cobranza por Vendedor', 'CRM & Audit Dashboard · Priorización para salir a cobrar', fechaReporte || refDate)

  let y = 46
  for (const v of plan) {
    const clientes = v.clientes.filter((c) => c.saldo > 0)
    if (!clientes.length) continue
    const title = v.vendor === 'SIN' ? 'SIN VENDEDOR' : `VEND ${v.vendor}`
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.setTextColor(30, 41, 59)
    doc.text(
      `${title} · ${fmtInt(clientes.length)} clientes con deuda vencida · Deuda ${fmtMoney(clientes.reduce((a, c) => a + c.saldo, 0))}`,
      margin,
      y
    )
    y += 3

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Cliente', 'Nro.', 'Localidad', 'Fact.', 'Mora máx.', 'Sin pago', '% Cobrado', 'Deuda']],
      body: clientes.map((c) => [
        c.cliente,
        c.nro,
        c.localidad,
        fmtInt(c.cbts),
        `${fmtInt(Math.round(c.moraMax))} d`,
        c.diasSinPago == null ? '—' : `${fmtInt(c.diasSinPago)} d`,
        `${fmtInt(Math.round(c.pctCobrado))}%`,
        fmtMoney(c.saldo),
      ]),
      theme: 'grid',
      headStyles: { fillColor: [30, 41, 59] },
      willDrawCell: (data) => {
        if (data.section === 'head') return
        if (data.column.index === 7) data.cell.styles.halign = 'right'
      },
      styles: { fontSize: 7.5, cellPadding: 1.5 },
      columnStyles: { 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' }, 6: { halign: 'right' }, 7: { halign: 'right' } },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 4 && data.row.raw && data.row.raw[4]) {
          const mora = parseInt(data.row.raw[4], 10)
          if (mora > 90) data.cell.styles.textColor = [190, 18, 60]
          else if (mora > 60) data.cell.styles.textColor = [217, 119, 6]
        }
      },
    })
    y = doc.lastAutoTable.finalY + 8

    if (y > 275) {
      doc.addPage()
      y = 14
    }
  }

  footer(doc, margin)
  const safe = fechaReporte || refDate
  doc.save(`Plan_Cobranza_${safe}.pdf`)
}

/**
 * Aging 360° por Cliente — deuda de cada cuenta en los 7 buckets por las dos
 * dimensiones de mora (desde venta y desde vencimiento).
 */
export function buildAging360Pdf({ rows, refDate, perfiles = [], fechaReporte = null }) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const pageW = doc.internal.pageSize.getWidth()
  const margin = 14

  header(doc, pageW, margin, 'Envejecimiento de Deuda 360° por Cliente', 'CRM & Audit Dashboard · Antigüedad desde venta y desde vencimiento', fechaReporte || refDate)

  const labels = AGING_BUCKETS.map((b) => b.label)
  autoTable(doc, {
    startY: 46,
    margin: { left: margin, right: margin },
    head: [['Cliente', 'Nro.', 'Localidad', 'VEND', 'Deuda', ...labels]],
    body: perfiles.map((p) => [
      p.cliente,
      p.nro,
      p.localidad,
      p.vendor == null ? '—' : `VEND ${p.vendor}`,
      fmtMoney(p.bruto),
      ...labels.map((l) => {
        const b = AGING_BUCKETS.find((x) => x.label === l)
        return fmtMoney(p.bucketsVenta[b.key] || 0)
      }),
    ]),
    theme: 'striped',
    headStyles: { fillColor: [99, 102, 241] },
    styles: { fontSize: 7.5, cellPadding: 1.4 },
    columnStyles: { 4: { halign: 'right', fontStyle: 'bold' }, ...Object.fromEntries(labels.map((_, i) => [i + 5, { halign: 'right' }])) },
  })

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(30, 41, 59)
  doc.text(
    `Totales (desde venta): ${labels.map((l) => {
      const b = AGING_BUCKETS.find((x) => x.label === l)
      const sum = perfiles.reduce((a, p) => a + (p.bucketsVenta[b.key] || 0), 0)
      return `${l}: ${fmtMoney(sum)}`
    }).join('  ·  ')}`,
    margin,
    doc.lastAutoTable.finalY + 6
  )

  footer(doc, margin)
  const safe = fechaReporte || refDate
  doc.save(`Aging_360_${safe}.pdf`)
}

/**
 * Comportamiento de Pago — quiénes pagan poco, a destiempo o nunca.
 */
export function buildComportamientoPagoPdf({ rows, refDate, cuentas = [], fechaReporte = null }) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const pageW = doc.internal.pageSize.getWidth()
  const margin = 14

  header(doc, pageW, margin, 'Comportamiento de Pago por Cliente', 'CRM & Audit Dashboard · Detecta clientes que pagan poco o a destiempo', fechaReporte || refDate)

  autoTable(doc, {
    startY: 46,
    margin: { left: margin, right: margin },
    head: [['Cliente', 'Nro.', 'Localidad', 'VEND', 'Emitido', 'Cobrado', '% Cobrado', 'Impagas', 'Parciales', 'Pagadas', 'Últ. pago', 'Sin pago']],
    body: cuentas.map((c) => [
      c.cliente,
      c.nro,
      c.localidad,
      c.vendor == null ? '—' : `VEND ${c.vendor}`,
      fmtMoney(c.emitido),
      fmtMoney(c.cobrado),
      `${fmtInt(Math.round(c.pctCobrado))}%`,
      fmtInt(c.impagas),
      fmtInt(c.parciales),
      fmtInt(c.pagadas),
      c.ultpag ? fmtDate(c.ultpag) : 'Nunca',
      c.diasSinPago == null ? '—' : `${fmtInt(c.diasSinPago)} d`,
    ]),
    theme: 'striped',
    headStyles: { fillColor: [99, 102, 241] },
    styles: { fontSize: 7.5, cellPadding: 1.4 },
    columnStyles: {
      4: { halign: 'right' }, 5: { halign: 'right' }, 6: { halign: 'right', fontStyle: 'bold' },
      7: { halign: 'right' }, 8: { halign: 'right' }, 9: { halign: 'right' }, 11: { halign: 'right' },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 6) {
        const pct = parseInt(String(data.cell.raw || '0'), 10)
        if (pct < 20) data.cell.styles.textColor = [190, 18, 60]
        else if (pct < 50) data.cell.styles.textColor = [217, 119, 6]
        else data.cell.styles.textColor = [22, 163, 74]
      }
    },
  })

  footer(doc, margin)
  const safe = fechaReporte || refDate
  doc.save(`Comportamiento_Pago_${safe}.pdf`)
}

/**
 * Deuda Vencida vs. Por Vencer — separa la cartera vencida de la que vence pronto.
 */
export function buildVencidoPorVencerPdf({ rows, refDate, seg = null, fechaReporte = null }) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const pageW = doc.internal.pageSize.getWidth()
  const margin = 14

  header(doc, pageW, margin, 'Deuda Vencida vs. Por Vencer', 'CRM & Audit Dashboard · Anticipación de cobros y caja', fechaReporte || refDate)

  const orden = ['vencido', 'vence_30', 'vence_60', 'posterior']
  autoTable(doc, {
    startY: 46,
    margin: { left: margin, right: margin },
    head: [['Segmento', 'Cuentas', 'Comprobantes', 'Bruto', 'Acreedor', 'Neto']],
    body: orden.map((k) => {
      const s = seg[k]
      return [s.label, fmtInt(s.cuentas), fmtInt(s.cbts), fmtMoney(s.bruto), fmtMoney(s.acreedor), fmtMoney(s.neto)]
    }),
    theme: 'striped',
    headStyles: { fillColor: [99, 102, 241] },
    styles: { fontSize: 9, cellPadding: 2 },
    columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right', fontStyle: 'bold' } },
  })

  const vencido = seg.vencido
  const totalBruto = orden.reduce((a, k) => a + seg[k].bruto, 0)
  const pctVencido = totalBruto > 0 ? (vencido.bruto / totalBruto) * 100 : 0

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.setTextColor(30, 41, 59)
  doc.text(`El ${pctVencido.toLocaleString('es-AR', { maximumFractionDigits: 1 })}% de la deuda bruta ya está vencida (${fmtMoney(vencido.bruto)})`, margin, doc.lastAutoTable.finalY + 8)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(100, 116, 139)
  doc.text(`Antigüedad promedio desde vencimiento de la parte vencida: ${fmtInt(Math.round(vencido.bruto ? vencido.promedioMora || 0 : 0))} días`, margin, doc.lastAutoTable.finalY + 13)

  footer(doc, margin)
  const safe = fechaReporte || refDate
  doc.save(`Vencido_vs_Por_Vencer_${safe}.pdf`)
}

const COLORES_MORA = {
  no_vencido: [46, 158, 111],
  s1: [62, 207, 142],
  s2: [201, 166, 0],
  s3: [217, 122, 6],
  s4: [207, 58, 84],
}

const hexA = (rgb) => `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`

/** Dibuja un donut (gráfico de torta con centro hueco) en el PDF. */
function dibujarDonut(doc, cx, cy, radioExt, radioInt, datos) {
  const total = datos.reduce((a, d) => a + d.valor, 0)
  if (total <= 0) {
    doc.setFillColor(226, 232, 240)
    doc.circle(cx, cy, radioExt, 'F')
    doc.setFillColor(255, 255, 255)
    doc.circle(cx, cy, radioInt, 'F')
    return
  }

  const PASOS = 28
  let inicio = -90 // 0° = arriba, avanzamos en sentido horario
  for (const d of datos) {
    if (d.valor <= 0) continue
    const fin = inicio + (d.valor / total) * 360
    doc.setFillColor(...d.color)
    // Arco externo
    for (let i = 0; i <= PASOS; i += 1) {
      const ang = ((inicio + (fin - inicio) * (i / PASOS)) * Math.PI) / 180
      const x = cx + radioExt * Math.cos(ang)
      const y = cy + radioExt * Math.sin(ang)
      if (i === 0) doc.moveTo(x, y)
      else doc.lineTo(x, y)
    }
    // Arco interno en sentido inverso
    for (let i = PASOS; i >= 0; i -= 1) {
      const ang = ((inicio + (fin - inicio) * (i / PASOS)) * Math.PI) / 180
      const x = cx + radioInt * Math.cos(ang)
      const y = cy + radioInt * Math.sin(ang)
      doc.lineTo(x, y)
    }
    doc.close()
    doc.fill()
    inicio = fin
  }
  // Centro hueco
  doc.setFillColor(255, 255, 255)
  doc.circle(cx, cy, radioInt, 'F')
}

/** Encabezado corporativo reutilizable para el informe de análisis de deuda. */
function headerAnalisis(doc, pageW, margin, ev, fecha, resultado) {
  const W = pageW
  doc.setFillColor(11, 16, 32)
  doc.rect(0, 0, W, 34, 'F')
  doc.setFillColor(33, 129, 95)
  doc.rect(0, 34, W, 1.6, 'F')
  doc.setFillColor(180, 216, 23)
  doc.rect(W - 46, 0, 46, 34, 'F')

  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(17)
  doc.text('GENVAL 360°', margin, 13)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(199, 210, 254)
  doc.text('CRM & Audit Dashboard  ·  Análisis de Deuda por Mora en Cheques', margin, 19)
  doc.setFontSize(7.5)
  doc.setTextColor(155, 174, 164)
  doc.text(`Corte: ${fmtDate(fecha)}  ·  Cliente Nro. ${ev.nro}`, margin, 27)

  // Sello de resultado en la franja lateral
  const sellos = {
    cumple: { texto: 'CUMPLE', bg: [22, 163, 74] },
    no_cumple: { texto: 'NO\nCUMPLE', bg: [207, 58, 84] },
    sin_deuda_vencida: { texto: 'SIN DEUDA\nVENCIDA', bg: [71, 85, 105] },
  }
  const sello = sellos[resultado] || sellos.sin_deuda_vencida
  doc.setFillColor(...sello.bg)
  doc.roundedRect(W - 43, 8, 40, 18, 2, 2, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  const lineas = sello.texto.split('\n')
  lineas.forEach((l, i) => doc.text(l, W - 23, 14.5 + i * 4.5, { align: 'center' }))
}

function pieAnalisis(doc, pageW, margin, fecha, pagina, totalPaginas) {
  const y = 287
  doc.setDrawColor(217, 226, 220)
  doc.line(margin, y, pageW - margin, y)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(6.8)
  doc.setTextColor(148, 163, 184)
  doc.text('GENVAL 360° · Informativo · La exigencia se aplica sobre saldos pendientes por segmento.', margin, y + 4)
  doc.text(`Pág. ${pagina}/${totalPaginas}`, pageW - margin, y + 4, { align: 'right' })
}

/**
 * Análisis de Deuda por Mora en Cheques — informe individual rediseñado.
 * Diseño corporativo: KPIs, donut de composición, barras de cumplimiento,
 * tablas con semáforo y detalle de cheques con paginación controlada.
 */
export function buildAnalisisDeudaMoraPdf({ evaluacion, refDate, fechaReporte = null }) {
  const ev = evaluacion
  if (!ev) return

  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const pageW = doc.internal.pageSize.getWidth()
  const pageH = doc.internal.pageSize.getHeight()
  const margin = 14
  const ancho = pageW - margin * 2
  const fecha = refDate || fechaReporte

  headerAnalisis(doc, pageW, margin, ev, fecha, ev.resultado)

  // ---------- Identidad del cliente ----------
  let y = 44
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.setTextColor(16, 31, 26)
  doc.text(ev.cliente || 'CLIENTE', margin, y)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(92, 110, 102)
  const ids = [`Nro. cuenta / orden: ${ev.nro}`]
  if (ev.cuit) ids.push(`CUIT/DNI: ${ev.cuit}`)
  if (ev.localidad) ids.push(ev.localidad)
  if (ev.vendor != null) ids.push(`VEND ${ev.vendor}`)
  doc.text(ids.join('   ·   '), margin, y + 5)

  // ---------- KPI cards ----------
  y = 56
  const kpis = [
    { label: 'DEUDA TOTAL PENDIENTE', valor: fmtMoney(ev.resumen.deudaTotal), color: [33, 129, 95], icono: '▣' },
    { label: 'DEUDA VENCIDA', valor: fmtMoney(ev.resumen.deudaVencida), color: [207, 58, 84], icono: '◷' },
    { label: 'CHEQUES NO VENCIDOS', valor: fmtInt(ev.resumen.cantNoVencidos), sub: fmtMoney(ev.resumen.deudaNoVencida), color: [180, 145, 15], icono: '◷' },
    { label: 'TOTAL DE CHEQUES', valor: fmtInt(ev.resumen.totalCheques), color: [71, 85, 105], icono: '≡' },
  ]
  const gap = 3
  const kw = (ancho - gap * 3) / 4
  kpis.forEach((k, i) => {
    const x = margin + i * (kw + gap)
    doc.setFillColor(243, 246, 243)
    doc.setDrawColor(217, 226, 220)
    doc.roundedRect(x, y, kw, 26, 2, 2, 'FD')
    doc.setFillColor(...k.color)
    doc.roundedRect(x, y, kw, 1.5, 0.8, 0.8, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(6.6)
    doc.setTextColor(92, 110, 102)
    doc.text(k.label, x + 3, y + 6)
    doc.setFontSize(k.valor.length > 10 ? 9 : 10)
    doc.setTextColor(...k.color)
    doc.text(String(k.valor), x + 3, y + 15)
    if (k.sub) {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(6.5)
      doc.setTextColor(92, 110, 102)
      doc.text(k.sub, x + 3, y + 21)
    }
  })

  // ---------- Gráfico de torta + leyenda ----------
  y = 88
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.setTextColor(16, 31, 26)
  doc.text('Composición de la deuda por segmento', margin, y)

  const datosTorta = ev.segmentos
    .filter((s) => s.deuda > 0)
    .map((s) => ({
      valor: s.deuda,
      color: COLORES_MORA[s.key] || [148, 163, 184],
      label: s.label,
      pct: ev.resumen.deudaTotal > 0 ? (s.deuda / ev.resumen.deudaTotal) * 100 : 0,
    }))

  const centroX = margin + 34
  const centroY = y + 33
  dibujarDonut(doc, centroX, centroY, 24, 13, datosTorta)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.setTextColor(16, 31, 26)
  doc.text(fmtMoney(ev.resumen.deudaTotal), centroX, centroY - 1, { align: 'center' })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(6.5)
  doc.setTextColor(92, 110, 102)
  doc.text('deuda total', centroX, centroY + 4, { align: 'center' })

  const lx = margin + 68
  const ly = y + 8
  datosTorta.forEach((d, i) => {
    const rowY = ly + i * 9
    doc.setFillColor(...d.color)
    doc.roundedRect(lx, rowY - 3, 3.5, 3.5, 0.6, 0.6, 'F')
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(30, 41, 59)
    doc.text(d.label, lx + 6, rowY)
    doc.setFont('helvetica', 'bold')
    doc.text(fmtMoney(d.valor), lx + 55, rowY, { align: 'right' })
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    doc.setTextColor(92, 110, 102)
    doc.text(`${d.pct.toLocaleString('es-AR', { maximumFractionDigits: 1 })} %`, lx + 78, rowY, { align: 'right' })
  })

  y = centroY + 30

  // ---------- Barras de cumplimiento por segmento ----------
  if (y > pageH - 70) {
    doc.addPage()
    y = 16
  }
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.setTextColor(16, 31, 26)
  doc.text('Cumplimiento por segmento', margin, y)
  y += 4

  const barX = margin + 38
  const barW = ancho - 38 - 26
  ev.segmentos
    .filter((s) => s.esVencido && s.cantidad > 0)
    .forEach((s) => {
      const rowY = y
      const color = COLORES_MORA[s.key] || [148, 163, 184]
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(7.5)
      doc.setTextColor(30, 41, 59)
      doc.text(s.label, margin, rowY + 2)
      doc.setFontSize(6.5)
      doc.setTextColor(92, 110, 102)
      doc.text(`${s.cantidad} cheq. · exige ${s.minPct} %`, margin, rowY + 6)

      // Fondo de la barra (nivel exigido) y progreso (cancelado computable)
      doc.setFillColor(226, 232, 240)
      doc.roundedRect(barX, rowY, barW, 4, 1, 1, 'F')
      const denom = Math.max(s.minimo, s.cancelado, 1)
      const progreso = Math.min(1, s.cancelado / denom)
      if (progreso > 0) {
        doc.setFillColor(...(s.cumple ? [46, 158, 111] : color))
        doc.roundedRect(barX, rowY, barW * progreso, 4, 1, 1, 'F')
      }
      // Marca del mínimo exigible
      const marcaX = barX + barW * Math.min(1, s.minimo / denom)
      doc.setDrawColor(11, 16, 32)
      doc.setLineWidth(0.5)
      doc.line(marcaX, rowY - 1, marcaX, rowY + 5)

      doc.setFont('helvetica', 'bold')
      doc.setFontSize(7)
      doc.setTextColor(...(s.cumple ? [22, 163, 74] : [207, 58, 84]))
      doc.text(s.cumple ? 'CUMPLE' : 'FALTA', pageW - margin, rowY + 3, { align: 'right' })
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(6.5)
      doc.setTextColor(92, 110, 102)
      doc.text(
        `${fmtMoney(s.cancelado)} / ${fmtMoney(s.minimo)}   ·   dif. ${fmtMoney(s.diferencia)}`,
        barX,
        rowY + 9
      )
      y = rowY + 15
    })

  // ---------- Motivos de incumplimiento ----------
  if (ev.motivos && ev.motivos.length) {
    if (y > pageH - 55) {
      doc.addPage()
      y = 16
    }
    doc.setFillColor(251, 237, 240)
    doc.setDrawColor(207, 58, 84)
    doc.roundedRect(margin, y, ancho, 8 + ev.motivos.length * 5, 2, 2, 'FD')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8.5)
    doc.setTextColor(176, 42, 67)
    doc.text('INCUMPLIMIENTOS DETECTADOS', margin + 3, y + 5)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(153, 34, 58)
    ev.motivos.forEach((m, i) => doc.text(`• ${m}`, margin + 3, y + 10 + i * 5))
    y += 12 + ev.motivos.length * 5
  }

  // ---------- Tabla de segmentos ----------
  if (y > pageH - 48) {
    doc.addPage()
    y = 16
  }
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(16, 31, 26)
  doc.text('Clasificación por antigüedad de mora', margin, y)

  autoTable(doc, {
    startY: y + 3,
    margin: { left: margin, right: margin },
    head: [['Segmento', 'Cheq.', 'Deuda acumulada', '% exig.', 'Mínimo exigido', 'Cancelado', 'Diferencia', 'Estado']],
    body: ev.segmentos.map((s) => [
      s.label,
      fmtInt(s.cantidad),
      fmtMoney(s.deuda),
      s.esVencido ? `${s.minPct} %` : '—',
      s.esVencido ? fmtMoney(s.minimo) : '—',
      s.esVencido ? fmtMoney(s.cancelado) : '—',
      s.esVencido ? fmtMoney(s.diferencia) : '—',
      s.esVencido ? (s.cumple ? 'Cumple' : 'No cumple') : 'Separado',
    ]),
    theme: 'grid',
    headStyles: { fillColor: [11, 16, 32], textColor: [255, 255, 255], fontSize: 7.5, halign: 'center' },
    bodyStyles: { fontSize: 7.3, cellPadding: 1.6 },
    alternateRowStyles: { fillColor: [243, 246, 243] },
    styles: { lineColor: [217, 226, 220], lineWidth: 0.1 },
    columnStyles: {
      1: { halign: 'right' },
      2: { halign: 'right', fontStyle: 'bold' },
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right' },
      6: { halign: 'right', fontStyle: 'bold' },
      7: { halign: 'center' },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 7) {
        const v = String(data.cell.raw)
        if (v === 'No cumple') data.cell.styles.textColor = [176, 42, 67]
        if (v === 'Cumple') data.cell.styles.textColor = [22, 163, 74]
        if (v === 'Separado') data.cell.styles.textColor = [148, 163, 184]
        data.cell.styles.fontStyle = 'bold'
      }
      if (data.section === 'body' && data.column.index === 0) {
        const s = ev.segmentos[data.row.index]
        if (s) data.cell.styles.textColor = COLORES_MORA[s.key] || [30, 41, 59]
      }
    },
  })

  // ---------- Detalle de cheques ----------
  doc.addPage()
  let dy = 16
  // El detalle siempre arranca en hoja nueva para no fragmentar la tabla.
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.setTextColor(16, 31, 26)
  doc.text('Detalle de cheques', margin, dy)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.5)
  doc.setTextColor(92, 110, 102)
  doc.text('Trazabilidad de cada cheque: orden de compra, vencimiento, días de mora y saldo pendiente', margin, dy + 4.5)

  autoTable(doc, {
    startY: dy + 7,
    margin: { left: margin, right: margin, bottom: 20 },
    head: [['Nº cheque', 'Orden', 'Emisión', 'Venc.', 'Mora', 'Importe', 'Cancelado', 'Saldo pend.', 'Segmento', 'Estado']],
    body: ev.cheques.map((c) => [
      c.cbt || '—',
      c.orden,
      fmtDate(c.fecha),
      fmtDate(c.vecmto),
      `${fmtInt(c.diasMora)} d`,
      fmtMoney(c.importe),
      fmtMoney(c.pagos),
      fmtMoney(c.saldo),
      c.segmentoLabel,
      c.estado,
    ]),
    theme: 'striped',
    headStyles: { fillColor: [33, 129, 95], textColor: [255, 255, 255], fontSize: 7, halign: 'center' },
    bodyStyles: { fontSize: 7, cellPadding: 1.4 },
    alternateRowStyles: { fillColor: [243, 246, 243] },
    styles: { lineColor: [217, 226, 220], lineWidth: 0.1 },
    columnStyles: {
      4: { halign: 'right' },
      5: { halign: 'right' },
      6: { halign: 'right' },
      7: { halign: 'right', fontStyle: 'bold' },
      9: { halign: 'center' },
    },
    didParseCell: (data) => {
      if (data.section === 'body') {
        const c = ev.cheques[data.row.index]
        if (data.column.index === 4 && c && c.diasMora > 60) data.cell.styles.textColor = [207, 58, 84]
        if (data.column.index === 7) data.cell.styles.textColor = [176, 42, 67]
        if (data.column.index === 8 && c) data.cell.styles.textColor = COLORES_MORA[c.segmento] || [30, 41, 59]
      }
    },
  })

  const paginas = doc.internal.getNumberOfPages()
  for (let p = 1; p <= paginas; p += 1) {
    doc.setPage(p)
    pieAnalisis(doc, pageW, margin, fecha, p, paginas)
  }

  doc.save(`Analisis_Deuda_${ev.nro}_${fecha}.pdf`)
}
