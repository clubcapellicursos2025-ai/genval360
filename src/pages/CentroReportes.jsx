import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useData } from '../lib/data.jsx'
import { Card } from '../components/ui/Card.jsx'
import { Badge } from '../components/ui/Badge.jsx'
import { DataTable } from '../components/ui/DataTable.jsx'
import { StatBar } from '../components/ui/StatBar.jsx'
import {
  buildHojaDeRutaPdf,
  buildResumenPdf,
  buildPlanCobranzaPdf,
  buildAging360Pdf,
  buildComportamientoPagoPdf,
  buildVencidoPorVencerPdf,
} from '../lib/pdf.js'
import {
  computePortfolio,
  carteraPorPlazo,
  comportamientoPago,
  planCobranza,
  clientProfile,
} from '../lib/genval/metrics.js'
import { AGING_BUCKETS } from '../lib/genval/schema.js'
import { fmtMoney, fmtDate, fmtInt, fmtPct, cls } from '../lib/format.js'
import { todayISO } from '../lib/genval/parser.js'

const TABS = [
  { key: 'plan', label: '📋 Plan de Cobranza' },
  { key: 'aging', label: '🕰️ Aging 360°' },
  { key: 'pago', label: '💳 Comportamiento de Pago' },
  { key: 'plazo', label: '⏳ Vencida vs. Por Vencer' },
  { key: 'hoja', label: '🖨️ Hoja de Ruta' },
  { key: 'resumen', label: '📄 Resumen Ejecutivo' },
]

function exportCsv(rows, refDate) {
  const head = ['CLIENTE', 'NRO', 'LOCALIDAD', 'DOMICILIO', 'MARCA', 'VEND', 'CPBT', 'FECHA', 'VECMTO', 'MORA', 'IMPORTE', 'PAGOS', 'SALDO', 'FP', 'ULTPAG']
  const lines = [
    head.join(';'),
    ...rows.map((r) =>
      [
        r.cliente,
        r.nro,
        r.localidad,
        r.domicilio,
        r.brand,
        r.vendor ?? '',
        r.cbt,
        r.fecha || '',
        r.vecmto || '',
        r.mora,
        r.importe,
        r.pagos,
        r.saldo,
        r.fp,
        r.ultpag || '',
      ]
        .map((c) => `"${String(c).replace(/"/g, '""')}"`)
        .join(';')
    ),
  ]
  const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `GENVAL_Cartera_${refDate}.csv`
  a.click()
  URL.revokeObjectURL(a.href)
}

export function CentroReportes() {
  const { rows, refDate, derived } = useData()
  const navigate = useNavigate()
  const [vendorSel, setVendorSel] = useState('all')
  const [soloVencido, setSoloVencido] = useState(false)
  const [tab, setTab] = useState('plan')

  const vendors = useMemo(() => {
    const vs = derived?.vendorStats || []
    return vs.map((v) => ({ vendor: v.vendor, saldo: v.saldo })).sort((a, b) => a.vendor - b.vendor)
  }, [derived])

  const scoped = useMemo(() => {
    const source = vendorSel === 'all' ? rows : rows.filter((r) => r.vendor === Number(vendorSel))
    return soloVencido ? source.filter((r) => r.saldo > 0 && r.vecmto && r.vecmto < refDate) : source
  }, [rows, vendorSel, soloVencido, refDate])

  const plan = useMemo(() => planCobranza(scoped, refDate), [scoped, refDate])
  const seg = useMemo(() => carteraPorPlazo(scoped, refDate), [scoped, refDate])
  const comportamiento = useMemo(() => comportamientoPago(scoped, refDate), [scoped, refDate])
  const portfolio = useMemo(() => computePortfolio(scoped, refDate), [scoped, refDate])

  const aging360 = useMemo(() => {
    const map = new Map()
    for (const r of scoped) {
      const k = r.nro || r.cliente
      if (!map.has(k)) map.set(k, [])
      map.get(k).push(r)
    }
    return [...map.values()]
      .map((rs) => clientProfile(rs, refDate))
      .filter(Boolean)
      .sort((a, b) => b.bruto - a.bruto)
  }, [scoped, refDate])

  const totalBruto = scoped.reduce((a, r) => a + Math.max(0, r.saldo), 0)
  const cuentas = new Set(scoped.map((r) => r.nro)).size
  const comprobantes = scoped.length

  const vendorLabel = vendorSel === 'all' ? 'Cartera Global' : `VEND ${vendorSel}`
  const fechaReporte = todayISO()

  const handleExport = () => {
    const base = { rows: scoped, refDate, fechaReporte }
    if (tab === 'plan') buildPlanCobranzaPdf({ ...base, plan })
    else if (tab === 'aging') buildAging360Pdf({ ...base, perfiles: aging360 })
    else if (tab === 'pago') buildComportamientoPagoPdf({ ...base, cuentas: comportamiento })
    else if (tab === 'plazo') buildVencidoPorVencerPdf({ ...base, seg })
    else if (tab === 'hoja') buildHojaDeRutaPdf({ ...base, vendor: vendorSel === 'all' ? null : Number(vendorSel), soloVencido })
    else buildResumenPdf({ ...base })
  }

  const planFlat = useMemo(() => {
    return plan.flatMap((v) => v.clientes.filter((c) => c.saldo > 0).map((c) => ({ ...c, vendor: v.vendor })))
  }, [plan])

  return (
    <div className="space-y-4">
      <Card title="Centro de Reportes" subtitle="Reportes operativos de cobranza · exportables a PDF y CSV">
        <div className="flex flex-wrap items-end gap-3">
          <label className="w-full sm:w-56">
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-mut-light dark:text-mut-dark">
              Vendedor
            </span>
            <select className="input" value={vendorSel} onChange={(e) => setVendorSel(e.target.value)}>
              <option value="all">Cartera Global</option>
              {vendors.map((v) => (
                <option key={v.vendor} value={v.vendor}>
                  VEND {v.vendor}
                </option>
              ))}
            </select>
          </label>
          <label className="flex w-full items-center gap-2 rounded-lg border border-border-light dark:border-border-dark px-3 py-2 sm:w-auto">
            <input
              type="checkbox"
              className="h-4 w-4 accent-primary-600"
              checked={soloVencido}
              onChange={(e) => setSoloVencido(e.target.checked)}
            />
            <span className="text-sm">Solo saldo vencido</span>
          </label>
          <div className="ml-auto flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-ghost"
              onClick={() =>
                navigate(vendorSel === 'all' ? '/aprobacion-pedidos' : `/aprobacion-pedidos?vendedor=${vendorSel}`)
              }
            >
              ✅ Aprobación de Pedidos
            </button>
            <button type="button" className="btn-ghost" onClick={() => exportCsv(scoped, refDate)}>
              ⬇ CSV
            </button>
            <button type="button" className="btn-primary" onClick={handleExport}>
              🖨️ Exportar PDF
            </button>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
        <div className="card p-4">
          <p className="text-[11px] font-semibold uppercase text-mut-light dark:text-mut-dark">Informe</p>
          <p className="mt-1 text-xl font-bold">{vendorLabel}</p>
          <p className="text-xs text-mut-light dark:text-mut-dark">{soloVencido ? 'Solo vencido' : 'Cartera completa'}</p>
        </div>
        <div className="card p-4">
          <p className="text-[11px] font-semibold uppercase text-mut-light dark:text-mut-dark">Clientes</p>
          <p className="mt-1 text-xl font-bold tabular-nums">{fmtInt(cuentas)}</p>
        </div>
        <div className="card p-4">
          <p className="text-[11px] font-semibold uppercase text-mut-light dark:text-mut-dark">Comprobantes</p>
          <p className="mt-1 text-xl font-bold tabular-nums">{fmtInt(comprobantes)}</p>
        </div>
        <div className="card p-4">
          <p className="text-[11px] font-semibold uppercase text-mut-light dark:text-mut-dark">Deuda bruta</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-danger-500">{fmtMoney(totalBruto)}</p>
        </div>
        <div className="card p-4">
          <p className="text-[11px] font-semibold uppercase text-mut-light dark:text-mut-dark">Vencida ahora</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-danger-500">{fmtMoney(seg.vencido.bruto)}</p>
          <p className="text-xs text-mut-light dark:text-mut-dark">{fmtPct(totalBruto ? (seg.vencido.bruto / totalBruto) * 100 : 0, 0)} de la deuda</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 rounded-xl border border-border-light/70 p-1 dark:border-border-dark/70">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={cls(
              'rounded-lg px-3 py-1.5 text-sm font-medium transition',
              tab === t.key ? 'bg-primary-500 text-white shadow-glow' : 'text-mut-light dark:text-mut-dark hover:bg-card-2-light dark:hover:bg-card-2-dark'
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'plan' && (
        <Card
          title="Plan de Cobranza por Vendedor"
          subtitle="Clientes con deuda priorizados por mora y saldo · para que cada vendedor salga a cobrar"
          right={<Badge tone="indigo">{fmtInt(planFlat.length)} clientes</Badge>}
          bodyClassName="p-0"
        >
          <DataTable
            data={planFlat}
            pageSize={15}
            rowKey={(c) => `${c.vendor}-${c.nro}`}
            columns={[
              { key: 'cliente', label: 'Cliente', sortable: true, render: (c) => <span className="font-medium">{c.cliente}</span> },
              { key: 'nro', label: 'Nro', width: '80px' },
              { key: 'localidad', label: 'Localidad', render: (c) => <span className="text-xs">{c.localidad || '—'}</span> },
              {
                key: 'vendor',
                label: 'VEND',
                width: '70px',
                render: (c) => <Badge tone="indigo">{c.vendor === 'SIN' ? 'SIN' : `VEND ${c.vendor}`}</Badge>,
              },
              { key: 'cbts', label: 'Fact.', align: 'right', render: (c) => <span className="tabular-nums">{fmtInt(c.cbts)}</span> },
              {
                key: 'moraMax',
                label: 'Mora máx.',
                align: 'right',
                render: (c) => <Badge tone={c.moraMax > 90 ? 'red' : c.moraMax > 60 ? 'amber' : 'slate'}>{fmtInt(Math.round(c.moraMax))} d</Badge>,
              },
              {
                key: 'diasSinPago',
                label: 'Sin pago',
                align: 'right',
                render: (c) => <span className="tabular-nums text-mut-light dark:text-mut-dark">{c.diasSinPago == null ? '—' : `${fmtInt(c.diasSinPago)} d`}</span>,
              },
              { key: 'pctCobrado', label: '% Cobrado', align: 'right', render: (c) => <span className="tabular-nums">{fmtInt(Math.round(c.pctCobrado))}%</span> },
              { key: 'saldo', label: 'Deuda', align: 'right', render: (c) => <span className="tabular-nums font-semibold text-danger-500">{fmtMoney(c.saldo)}</span> },
            ]}
          />
        </Card>
      )}

      {tab === 'aging' && (
        <Card
          title="Envejecimiento de Deuda 360° por Cliente"
          subtitle="Deuda por rango de antigüedad desde la venta (y desde vencimiento) para cada cuenta"
          right={<Badge tone="indigo">{fmtInt(aging360.length)} cuentas</Badge>}
          bodyClassName="p-0"
        >
          <DataTable
            data={aging360}
            pageSize={12}
            rowKey={(p) => p.nro}
            columns={[
              { key: 'cliente', label: 'Cliente', sortable: true, render: (c) => <span className="font-medium">{c.cliente}</span> },
              { key: 'nro', label: 'Nro', width: '80px' },
              { key: 'localidad', label: 'Localidad', render: (c) => <span className="text-xs">{c.localidad || '—'}</span> },
              { key: 'vendor', label: 'VEND', width: '70px', render: (c) => (c.vendor != null ? `VEND ${c.vendor}` : '—') },
              { key: 'bruto', label: 'Deuda', align: 'right', render: (c) => <span className="tabular-nums font-semibold">{fmtMoney(c.bruto)}</span> },
              {
                key: 'bucketVenta',
                label: 'Antigüedad desde venta (máx.)',
                align: 'right',
                render: (c) => <Badge tone={c.moraVentaMax > 120 ? 'red' : c.moraVentaMax > 60 ? 'amber' : 'slate'}>{fmtInt(Math.round(c.moraVentaMax))} d</Badge>,
              },
              { key: 'moraMax', label: 'Mora vto. (máx.)', align: 'right', render: (c) => <Badge tone={c.moraMax > 90 ? 'red' : c.moraMax > 60 ? 'amber' : 'slate'}>{fmtInt(Math.round(c.moraMax))} d</Badge> },
            ]}
          />
        </Card>
      )}

      {tab === 'pago' && (
        <Card
          title="Comportamiento de Pago por Cliente"
          subtitle="Quiénes pagan poco, a destiempo o nunca · % cobrado sobre emitido"
          right={<Badge tone="indigo">{fmtInt(comportamiento.length)} cuentas</Badge>}
          bodyClassName="p-0"
        >
          <DataTable
            data={comportamiento}
            pageSize={12}
            rowKey={(c) => c.nro}
            columns={[
              { key: 'cliente', label: 'Cliente', sortable: true, render: (c) => <span className="font-medium">{c.cliente}</span> },
              { key: 'localidad', label: 'Localidad', render: (c) => <span className="text-xs">{c.localidad || '—'}</span> },
              { key: 'vendor', label: 'VEND', width: '70px', render: (c) => (c.vendor != null ? `VEND ${c.vendor}` : '—') },
              { key: 'emitido', label: 'Emitido', align: 'right', render: (c) => <span className="tabular-nums">{fmtMoney(c.emitido)}</span> },
              { key: 'cobrado', label: 'Cobrado', align: 'right', render: (c) => <span className="tabular-nums text-success-500">{fmtMoney(c.cobrado)}</span> },
              {
                key: 'pctCobrado',
                label: '% Cobrado',
                align: 'right',
                render: (c) => (
                  <span className={cls('tabular-nums font-semibold', c.pctCobrado < 20 ? 'text-danger-500' : c.pctCobrado < 50 ? 'text-warning-500' : 'text-success-500')}>
                    {fmtInt(Math.round(c.pctCobrado))}%
                  </span>
                ),
              },
              { key: 'impagas', label: 'Impagas', align: 'right', render: (c) => <span className="tabular-nums">{fmtInt(c.impagas)}</span> },
              { key: 'parciales', label: 'Parciales', align: 'right', render: (c) => <span className="tabular-nums">{fmtInt(c.parciales)}</span> },
              { key: 'pagadas', label: 'Pagadas', align: 'right', render: (c) => <span className="tabular-nums">{fmtInt(c.pagadas)}</span> },
              { key: 'ultpag', label: 'Últ. pago', render: (c) => (c.ultpag ? fmtDate(c.ultpag) : <Badge tone="red">Nunca</Badge>) },
            ]}
          />
        </Card>
      )}

      {tab === 'plazo' && (
        <div className="space-y-4">
          <Card title="Deuda Vencida vs. Por Vencer" subtitle="Segmentación por plazo de vencimiento para anticipar cobros">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {['vencido', 'vence_30', 'vence_60', 'posterior'].map((k) => {
                const s = seg[k]
                return (
                  <div key={k} className={cls('card p-4', k === 'vencido' && 'border-danger-300 dark:border-danger-700/50')}>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-mut-light dark:text-mut-dark">{s.label}</p>
                    <p className={cls('mt-1 text-xl font-bold tabular-nums', k === 'vencido' ? 'text-danger-500' : '')}>{fmtMoney(s.bruto)}</p>
                    <p className="text-xs text-mut-light dark:text-mut-dark">
                      {fmtInt(s.cuentas)} cuentas · {fmtInt(s.cbts)} comprobantes
                    </p>
                  </div>
                )
              })}
            </div>
            <div className="mt-4 space-y-2.5">
              {['vencido', 'vence_30', 'vence_60', 'posterior'].map((k) => {
                const s = seg[k]
                const pct = totalBruto > 0 ? (s.bruto / totalBruto) * 100 : 0
                 const color = k === 'vencido' ? '#8E1F35' : k === 'vence_30' ? '#D97A06' : k === 'vence_60' ? '#2E9E6F' : '#21815F'
                return <StatBar key={k} label={s.label} value={fmtMoney(s.bruto)} pct={pct} color={color} />
              })}
            </div>
            {seg.vencido.promedioMora > 0 && (
              <p className="mt-3 text-sm text-mut-light dark:text-mut-dark">
                ⏳ La parte vencida promedia <b className="text-danger-500">{fmtInt(Math.round(seg.vencido.promedioMora))} días</b> de atraso desde el vencimiento.
              </p>
            )}
          </Card>
        </div>
      )}

      {tab === 'hoja' && (
        <Card
          title="Hoja de Ruta de Cobranza Semanal"
          subtitle={`${vendorLabel} · imprimible para el vendedor · ${fmtInt(scoped.length)} comprobantes`}
          bodyClassName="p-0"
        >
          <DataTable
            data={scoped.slice(0, 200)}
            pageSize={14}
            rowKey={(r) => `${r.cbt}-${r.fecha}`}
            columns={[
              { key: 'cliente', label: 'Cliente', sortable: true },
              { key: 'localidad', label: 'Localidad', sortable: true },
              { key: 'brand', label: 'Marca', sortable: true, render: (r) => <Badge tone="slate">{r.brand}</Badge> },
              { key: 'cbt', label: 'CPBT', render: (r) => <span className="font-mono text-xs">{r.cbt}</span> },
              { key: 'vecmto', label: 'Venc.', render: (r) => fmtDate(r.vecmto) },
              { key: 'mora', label: 'Mora', sortable: true, align: 'right', render: (r) => <span className="tabular-nums">{fmtInt(r.mora)} d</span> },
              { key: 'importe', label: 'Importe', sortable: true, align: 'right', render: (r) => <span className="tabular-nums">{fmtMoney(r.importe)}</span> },
              { key: 'saldo', label: 'Saldo', sortable: true, align: 'right', render: (r) => <span className="tabular-nums font-semibold text-danger-500">{fmtMoney(r.saldo)}</span> },
            ]}
          />
        </Card>
      )}

      {tab === 'resumen' && (
        <div className="space-y-4">
          <Card title="Resumen Ejecutivo de Cartera" subtitle={`${vendorLabel} · KPIs globales al corte ${fmtDate(fechaReporte)}`}>
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              <div className="card p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-mut-light dark:text-mut-dark">Deuda bruta</p>
                <p className="mt-1 text-xl font-bold tabular-nums text-danger-500">{fmtMoney(portfolio.totalBruto)}</p>
              </div>
              <div className="card p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-mut-light dark:text-mut-dark">Neto a cobrar</p>
                <p className="mt-1 text-xl font-bold tabular-nums">{fmtMoney(portfolio.netoReal)}</p>
                <p className="text-xs text-mut-light dark:text-mut-dark">Acreedores {fmtMoney(portfolio.acreedor)}</p>
              </div>
              <div className="card p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-mut-light dark:text-mut-dark">% Cobrado</p>
                <p className="mt-1 text-xl font-bold tabular-nums text-success-500">{fmtPct(portfolio.pctCobrado, 0)}</p>
                <p className="text-xs text-mut-light dark:text-mut-dark">{fmtMoney(portfolio.cobrado)} de {fmtMoney(portfolio.emitido)}</p>
              </div>
              <div className="card p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-mut-light dark:text-mut-dark">Morosidad crítica</p>
                <p className="mt-1 text-xl font-bold tabular-nums text-danger-500">{fmtPct(portfolio.morosidadCriticaPct, 1)}</p>
                <p className="text-xs text-mut-light dark:text-mut-dark">&gt;90 días de atraso</p>
              </div>
            </div>
            <div className="mt-4 grid gap-4 xl:grid-cols-2">
              <div className="space-y-2.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-mut-light dark:text-mut-dark">Aging · desde vencimiento</p>
                {AGING_BUCKETS.map((b) => (
                  <StatBar key={b.key} label={b.label} value={fmtMoney(portfolio.buckets[b.key] || 0)} pct={totalBruto ? ((portfolio.buckets[b.key] || 0) / totalBruto) * 100 : 0} color={b.color} />
                ))}
              </div>
              <div className="space-y-2.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-mut-light dark:text-mut-dark">Antigüedad · desde la venta</p>
                {AGING_BUCKETS.map((b) => (
                  <StatBar key={b.key} label={b.label} value={fmtMoney(portfolio.bucketsVenta[b.key] || 0)} pct={totalBruto ? ((portfolio.bucketsVenta[b.key] || 0) / totalBruto) * 100 : 0} color={b.color} />
                ))}
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  )
}
