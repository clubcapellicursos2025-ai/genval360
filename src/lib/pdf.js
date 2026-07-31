import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { AGING_BUCKETS } from './genval/schema.js'
import { bucketOf, moraOf } from './genval/age.js'
import { computePortfolio } from './genval/metrics.js'
import { fmtMoney, fmtDate, fmtInt } from './format.js'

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
      ['Morosidad crítica (>90 días)', `${portfolio.morosidadCriticaPct.toLocaleString('es-AR', { maximumFractionDigits: 1 })}%`],
      ['Ticket promedio de atraso', `${fmtInt(Math.round(portfolio.ticketPromedio))} días`],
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
    head: [['Aging of Debt', 'Saldo']],
    body: agingRows,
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
