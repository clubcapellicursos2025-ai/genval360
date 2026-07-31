import { useCallback, useMemo, useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { useData } from '../lib/data.jsx'
import { useCatalog } from '../lib/catalog.jsx'
import { Card } from '../components/ui/Card.jsx'
import { KpiCard } from '../components/ui/KpiCard.jsx'
import { Badge } from '../components/ui/Badge.jsx'
import { DataTable } from '../components/ui/DataTable.jsx'
import { AgingDonut } from '../components/charts/AgingDonut.jsx'
import { VendorStackedBar } from '../components/charts/VendorStackedBar.jsx'
import { vendorSummary, clientVendorMatrix } from '../lib/genval/relaciones.js'
import { topDeudores, bucketize } from '../lib/genval/metrics.js'
import { moraVentaOf } from '../lib/genval/age.js'
import { CHART_COLORS } from '../lib/genval/schema.js'
import { buildReporteVendedoresPdf } from '../lib/pdf.js'
import { fmtMoney, fmtCompact, fmtInt, fmtDate, cls } from '../lib/format.js'

const TABS = [
  { key: 'resumen', label: 'Resumen' },
  { key: 'deudas', label: 'Deudas por Vendedor' },
  { key: 'clientes', label: 'Clientes' },
  { key: 'facturas', label: 'Facturas' },
  { key: 'reporte', label: 'Reporte Dinámico' },
]

function VendTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border border-border-light dark:border-border-dark bg-card-light dark:bg-card-dark px-3 py-2 text-xs shadow-card">
      <p className="font-semibold">{label}</p>
      <div className="mt-0.5 space-y-0.5">
        {payload.map((p) => (
          <div key={p.dataKey} className="tabular-nums">
            {p.name}: <span className="font-semibold">{fmtMoney(p.value)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function exportCsv(rows, scopeLabel) {
  const lines = ['"VEND";"CPBT";"CLIENTE";"NRO";"LOCALIDAD";"FECHA";"VENCIMIENTO";"IMPORTE";"PAGOS";"SALDO";"MORA_VTO";"MORA_VENTA";"ULTPAG";"MARCA"']
  for (const r of rows) {
    lines.push(
      [
        r.vendor ?? '',
        r.cbt,
        r.cliente,
        r.nro,
        r.localidad,
        r.fecha || '',
        r.vecmto || '',
        String(r.importe).replace('.', ','),
        String(r.pagos).replace('.', ','),
        String(r.saldo).replace('.', ','),
        r.mora ?? '',
        moraVentaOf(r, refDate) ?? '',
        r.ultpag || '',
        r.brand ?? '',
      ]
        .map((c) => `"${String(c).replace(/"/g, '""')}"`)
        .join(';')
    )
  }
  const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `Reporte_${scopeLabel.replace(/[^\w]+/g, '_')}.csv`
  a.click()
  URL.revokeObjectURL(a.href)
}

export function InfoVendedor() {
  const { rows, refDate } = useData()
  const { clientes: catClientes, vendedores: catVendedores } = useCatalog()

  const [selVend, setSelVend] = useState([])
  const [zona, setZona] = useState('')
  const [marca, setMarca] = useState('')
  const [tab, setTab] = useState('resumen')
  const [qFact, setQFact] = useState('')

  const zonaDeNro = useMemo(() => {
    const m = new Map()
    for (const c of catClientes) if (c.zona) m.set(String(c.nro), c.zona)
    return m
  }, [catClientes])

  const zonaDe = useCallback((r) => zonaDeNro.get(String(r.nro)) || r.localidad || '', [zonaDeNro])

  const zonas = useMemo(() => {
    const s = new Set()
    for (const r of rows) {
      const z = zonaDe(r)
      if (z) s.add(z)
    }
    return [...s].sort()
  }, [rows, zonaDe])

  const marcas = useMemo(() => [...new Set(rows.map((r) => r.brand).filter(Boolean))].sort(), [rows])
  const codigos = useMemo(
    () => [...new Set(rows.map((r) => r.vendor).filter((v) => v != null))].sort((a, b) => a - b),
    [rows]
  )

  const scoped = useMemo(
    () =>
      rows.filter((r) => {
        if (selVend.length && !selVend.includes(r.vendor)) return false
        if (zona && zonaDe(r) !== zona) return false
        if (marca && r.brand !== marca) return false
        return true
      }),
    [rows, selVend, zona, marca, zonaDe]
  )

  const vendors = useMemo(() => vendorSummary(scoped, refDate), [scoped, refDate])
  const porCliente = useMemo(() => topDeudores(scoped, refDate, { limit: 100000 }), [scoped, refDate])
  const matriz = useMemo(() => clientVendorMatrix(scoped, refDate), [scoped, refDate])

  const tot = useMemo(() => {
    const s = { importe: 0, pagos: 0, saldo: 0, cbts: scoped.length, clientes: new Set() }
    for (const r of scoped) {
      s.importe += r.importe
      s.pagos += r.pagos
      s.saldo += r.saldo
      s.clientes.add(r.nro || r.cliente)
    }
    s.clientes = s.clientes.size
    return s
  }, [scoped])

  const scopeLabel = [
    selVend.length ? `VEND ${selVend.join(' + ')}` : 'TODOS LOS VENDEDORES',
    zona ? `Zona ${zona}` : '',
    marca || '',
  ]
    .filter(Boolean)
    .join(' · ')

  const vendNombre = (code) => {
    if (code == null) return 'Sin vendedor'
    const v = catVendedores.find((x) => x.codigo === code)
    return v ? [v.apellido, v.nombre].filter(Boolean).join(' ') || `VEND ${code}` : `VEND ${code}`
  }

  const toggleVend = (c) =>
    setSelVend((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]))

  const moraTone = (m) => (m > 90 ? 'red' : m > 60 ? 'amber' : 'slate')

  const columnsDeudas = [
    {
      key: 'vendor',
      label: 'VEND',
      width: '70px',
      render: (v) => <span className="font-bold">{v.vendor == null ? 'SIN' : `VEND ${v.vendor}`}</span>,
    },
    {
      key: 'nombre',
      label: 'Vendedor',
      render: (v) => (
        <div>
          <span className="font-medium">{vendNombre(v.vendor)}</span>
          <p className="text-xs text-mut-light dark:text-mut-dark">{v.zonas.slice(0, 2).join(' · ') || '—'}</p>
        </div>
      ),
    },
    { key: 'clientes', label: 'Clientes', align: 'right', render: (v) => <span className="tabular-nums">{fmtInt(v.clientes)}</span> },
    { key: 'cbts', label: 'Facturas', align: 'right', render: (v) => <span className="tabular-nums">{fmtInt(v.cbts)}</span> },
    { key: 'importe', label: 'Vendido', align: 'right', render: (v) => <span className="tabular-nums">{fmtMoney(v.importe)}</span> },
    { key: 'pagos', label: 'Cobrado', align: 'right', render: (v) => <span className="tabular-nums text-success-500">{fmtMoney(v.pagos)}</span> },
    { key: 'saldo', label: 'Deuda en calle', align: 'right', render: (v) => <span className="tabular-nums font-semibold">{fmtMoney(v.saldo)}</span> },
    {
      key: 'moraMedia',
      label: 'Mora media',
      align: 'right',
      render: (v) => (
        <Badge tone={moraTone(v.moraMedia)}>
          {fmtInt(Math.round(v.moraMedia))} d
        </Badge>
      ),
    },
    { key: 'cobranzaPct', label: '% Cobro', align: 'right', render: (v) => <span className="tabular-nums">{fmtInt(v.cobranzaPct)}%</span> },
    { key: 'multi', label: 'Multimarca', render: (v) => <div className="flex flex-wrap gap-1">{v.brands.slice(0, 3).map((b) => <Badge key={b} tone="slate">{b}</Badge>)}</div> },
  ]

  const columnsClientes = [
    { key: 'cliente', label: 'Cliente', render: (c) => <span className="font-medium">{c.cliente}</span> },
    { key: 'nro', label: 'Nro', width: '80px' },
    { key: 'localidad', label: 'Localidad', render: (c) => <span className="text-xs">{c.localidad || '—'}</span> },
    { key: 'cbts', label: 'Facturas', align: 'right', render: (c) => <span className="tabular-nums">{fmtInt(c.comprobantes)}</span> },
    {
      key: 'moraMax',
      label: 'Mora máx.',
      align: 'right',
      render: (c) => <Badge tone={moraTone(c.moraMax)}>{fmtInt(Math.round(c.moraMax))} d</Badge>,
    },
    {
      key: 'saldo',
      label: 'Deuda',
      align: 'right',
      render: (c) => <span className={cls('tabular-nums font-semibold', c.saldo < 0 ? 'text-success-500' : '')}>{fmtMoney(c.saldo)}</span>,
    },
    { key: 'brands', label: 'Marcas', render: (c) => <div className="flex flex-wrap gap-1">{c.brands.slice(0, 3).map((b) => <Badge key={b} tone="slate">{b}</Badge>)}</div> },
  ]

  const columnsFacturas = [
    { key: 'cbt', label: 'CPBT', render: (r) => <span className="tabular-nums font-medium">{r.cbt}</span> },
    { key: 'cliente', label: 'Cliente', render: (r) => <span className="text-xs">{r.cliente}</span> },
    { key: 'nro', label: 'Nro', width: '70px' },
    { key: 'fecha', label: 'Emisión', render: (r) => <span className="text-xs">{fmtDate(r.fecha)}</span> },
    { key: 'vecmto', label: 'Vto.', render: (r) => <span className="text-xs">{fmtDate(r.vecmto)}</span> },
    { key: 'vendor', label: 'VEND', render: (r) => (r.vendor != null ? `VEND ${r.vendor}` : '—') },
    { key: 'brand', label: 'Marca', render: (r) => <Badge tone="slate">{r.brand || '—'}</Badge> },
    { key: 'importe', label: 'Importe', align: 'right', render: (r) => <span className="tabular-nums">{fmtMoney(r.importe)}</span> },
    { key: 'pagos', label: 'Pagado', align: 'right', render: (r) => <span className="tabular-nums">{fmtMoney(r.pagos)}</span> },
    { key: 'saldo', label: 'Saldo', align: 'right', render: (r) => <span className="tabular-nums font-semibold">{fmtMoney(r.saldo)}</span> },
    { key: 'mora', label: 'Mora vto.', align: 'right', render: (r) => <Badge tone={moraTone(r.mora || 0)}>{fmtInt(Math.round(r.mora || 0))} d</Badge> },
    {
      key: 'moraVenta',
      label: 'Desde venta',
      align: 'right',
      render: (r) => <span className="tabular-nums text-mut-light dark:text-mut-dark">{fmtInt(Math.round(moraVentaOf(r, refDate)))} d</span>,
    },
    {
      key: 'ultpag',
      label: 'Últ. pago',
      render: (r) => (r.ultpag ? fmtDate(r.ultpag) : '—'),
    },
  ]

  const topVend = vendors.slice(0, 12).map((v) => ({ name: v.vendor == null ? 'SIN' : `VEND ${v.vendor}`, saldo: v.saldo }))

  const csvScope = [
    selVend.length ? `VEND ${selVend.join('_')}` : 'TODOS',
    zona || 'todas-zonas',
    marca || 'todas-marcas',
  ].join('_')

  return (
    <div className="space-y-4">
      <Card title="Filtros dinámicos" subtitle="Seleccioná uno, varios o todos los vendedores · filtrá por zona y marca">
        <div className="space-y-3">
          <div>
            <p className="mb-1.5 text-xs font-semibold text-mut-light dark:text-mut-dark">Vendedores</p>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                className={cls('chip transition', selVend.length === 0 ? 'bg-primary-100 text-primary-700 dark:bg-primary-900/40 dark:text-primary-300' : 'bg-border-light text-mut-light dark:bg-border-dark dark:text-mut-dark hover:bg-primary-100')}
                onClick={() => setSelVend([])}
              >
                Todos
              </button>
              {codigos.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={cls('chip transition', selVend.includes(c) ? 'bg-primary-100 text-primary-700 dark:bg-primary-900/40 dark:text-primary-300' : 'bg-border-light text-mut-light dark:bg-border-dark dark:text-mut-dark hover:bg-primary-100')}
                  onClick={() => toggleVend(c)}
                >
                  VEND {c}
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-mut-light dark:text-mut-dark">Zona / Localidad</span>
              <select className="input" value={zona} onChange={(e) => setZona(e.target.value)}>
                <option value="">Todas las zonas</option>
                {zonas.map((z) => (
                  <option key={z} value={z}>{z}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-mut-light dark:text-mut-dark">Marca</span>
              <select className="input" value={marca} onChange={(e) => setMarca(e.target.value)}>
                <option value="">Todas las marcas</option>
                {marcas.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </Card>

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

      {tab === 'resumen' && (
        <>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-6">
            <KpiCard label="Vendido (emitido)" value={fmtMoney(tot.importe)} icon="🧾" tone="primary" />
            <KpiCard label="Cobrado" value={fmtMoney(tot.pagos)} icon="💵" tone="success" />
            <KpiCard label="Deuda en calle" value={fmtMoney(tot.saldo)} icon="💳" tone="danger" sub={scopeLabel} />
            <KpiCard label="Facturas" value={fmtInt(tot.cbts)} icon="📄" tone="warning" />
            <KpiCard label="Clientes" value={fmtInt(tot.clientes)} icon="🏢" tone="primary" />
            <KpiCard
              label="% Cobrado"
              value={fmtInt(tot.importe > 0 ? (tot.pagos / tot.importe) * 100 : 0) + '%'}
              icon="📈"
              tone="neutral"
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <Card title="Antigüedad de la deuda" subtitle={scopeLabel}>
              <AgingDonut {...bucketize(scoped, refDate)} height={270} />
            </Card>
            <Card title="Exposición por vendedor" subtitle="Apilado por rango de antigüedad">
              <VendorStackedBar data={vendors.map((v) => ({ name: v.vendor == null ? 'SIN' : `VEND ${v.vendor}`, ...v.buckets }))} height={270} />
            </Card>
          </div>

          <Card title="Top vendedores por deuda en calle" subtitle={scopeLabel}>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={topVend} layout="vertical" margin={{ top: 4, right: 12, bottom: 0, left: 12 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border-light dark:stroke-border-dark" horizontal={false} />
                <XAxis type="number" tickFormatter={fmtCompact} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} className="fill-mut-light dark:fill-mut-dark" />
                <YAxis type="category" dataKey="name" width={80} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} className="fill-mut-light dark:fill-mut-dark" />
                <Tooltip content={<VendTooltip />} cursor={{ fill: 'rgba(148,163,184,0.08)' }} />
                <Bar dataKey="saldo" name="Deuda en calle" fill={CHART_COLORS.saldoNeto} radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </>
      )}

      {tab === 'deudas' && (
        <Card title="Cuadro de deudas por vendedor" subtitle={`${scopeLabel} · ${fmtInt(vendors.length)} vendedores`} bodyClassName="p-0 h-[calc(100vh-260px)]">
          <DataTable columns={columnsDeudas} data={vendors} pageSize={15} rowKey={(v) => `v${v.vendor}`} emptyText="Sin vendedores en el alcance seleccionado" />
        </Card>
      )}

      {tab === 'clientes' && (
        <Card title="Clientes en el alcance" subtitle={`${scopeLabel} · ${fmtInt(porCliente.length)} clientes`} bodyClassName="p-0 h-[calc(100vh-260px)]">
          <DataTable columns={columnsClientes} data={porCliente} pageSize={15} rowKey={(c) => `c${c.nro}`} emptyText="Sin clientes en el alcance seleccionado" />
        </Card>
      )}

      {tab === 'facturas' && (
        <Card
          title="Facturas / Comprobantes"
          subtitle={`${scopeLabel} · ${fmtInt(scoped.length)} facturas · Deuda ${fmtMoney(tot.saldo)}`}
          right={
            <div className="flex items-center gap-2">
              <input type="search" className="input w-56" placeholder="Buscar CPBT, cliente, nro…" value={qFact} onChange={(e) => setQFact(e.target.value)} />
              <button type="button" className="btn-ghost text-xs" onClick={() => exportCsv(scoped, csvScope)}>⬇️ CSV</button>
            </div>
          }
          bodyClassName="p-0 h-[calc(100vh-260px)]"
        >
          <DataTable columns={columnsFacturas} data={scoped} search={qFact} searchKeys="cbt,cliente,nro,brand" pageSize={15} rowKey={(r) => `f${r.refKey}`} emptyText="Sin facturas en el alcance seleccionado" />
        </Card>
      )}

      {tab === 'reporte' && (
        <div className="space-y-4">
          <Card title="Reporte dinámico" subtitle={`Alcance actual: ${scopeLabel}`}>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="btn-primary"
                onClick={() =>
                  buildReporteVendedoresPdf({
                    rows: scoped,
                    refDate,
                    vendors,
                    scopeLabel,
                    fechaReporte: refDate,
                  })
                }
              >
                🖨️ Exportar PDF
              </button>
              <button type="button" className="btn-ghost" onClick={() => exportCsv(scoped, csvScope)}>
                ⬇️ Exportar CSV
              </button>
              <span className="text-xs text-mut-light dark:text-mut-dark">
                {fmtInt(tot.cbts)} facturas · {fmtInt(tot.clientes)} clientes · {fmtInt(vendors.length)} vendedores
              </span>
            </div>
          </Card>

          <Card title="Cuadro resumen por vendedor" subtitle={scopeLabel} bodyClassName="p-0 h-96">
            <DataTable columns={columnsDeudas} data={vendors} pageSize={15} rowKey={(v) => `v${v.vendor}`} emptyText="Sin vendedores en el alcance seleccionado" />
          </Card>

          <Card title="Clientes atendidos por varios vendedores" subtitle="Posibles cuentas compartidas / multimarca">
            <DataTable
              data={matriz.filter((c) => c.vendors.length > 1).sort((a, b) => b.saldo - a.saldo).slice(0, 50)}
              pageSize={10}
              rowKey={(c) => `m${c.nro}`}
              columns={[
                { key: 'cliente', label: 'Cliente', render: (c) => <span className="font-medium">{c.cliente}</span> },
                { key: 'nro', label: 'Nro', width: '80px' },
                {
                  key: 'vendors',
                  label: 'Vendedores que le vendieron',
                  render: (c) => (
                    <div className="flex flex-wrap gap-1.5">
                      {c.vendors.map((v) => (
                        <Badge key={v.vendor} tone={v.saldo < 0 ? 'green' : 'indigo'}>
                          VEND {v.vendor ?? 'SIN'} · {fmtMoney(v.saldo)}
                        </Badge>
                      ))}
                    </div>
                  ),
                },
                { key: 'cbts', label: 'Facturas', align: 'right', render: (c) => <span className="tabular-nums">{fmtInt(c.cbts)}</span> },
                { key: 'saldo', label: 'Deuda total', align: 'right', render: (c) => <span className="tabular-nums font-semibold">{fmtMoney(c.saldo)}</span> },
              ]}
            />
          </Card>
        </div>
      )}
    </div>
  )
}
