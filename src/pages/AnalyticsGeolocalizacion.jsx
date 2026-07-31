import { useMemo, useState } from 'react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { useData } from '../lib/data.jsx'
import { Card } from '../components/ui/Card.jsx'
import { KpiCard } from '../components/ui/KpiCard.jsx'
import { Badge } from '../components/ui/Badge.jsx'
import { DataTable } from '../components/ui/DataTable.jsx'
import { byLocalidad, topDeudores } from '../lib/genval/metrics.js'
import { CHART_COLORS } from '../lib/genval/schema.js'
import { fmtMoney, fmtCompact, fmtInt, cls } from '../lib/format.js'

function LocTooltip({ active, payload, label }) {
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

export function AnalyticsGeolocalizacion() {
  const { rows, refDate } = useData()
  const [focus, setFocus] = useState(null)

  const localidades = useMemo(() => byLocalidad(rows, refDate), [rows, refDate])
  const top12 = localidades.slice(0, 12).map((l) => ({ name: l.localidad, bruto: l.bruto, neto: l.neto }))

  const concentracion = useMemo(() => {
    const total = localidades.reduce((a, l) => a + l.bruto, 0)
    return total > 0 ? (localidades[0]?.bruto / total) * 100 : 0
  }, [localidades])

  const drillClients = useMemo(() => {
    if (!focus) return []
    return topDeudores(rows.filter((r) => r.localidad === focus), refDate, { limit: 30 }).slice(0, 12)
  }, [focus, rows, refDate])

  const friccion = useMemo(() => {
    return localidades.filter((l) => l.bruto > 0).sort((a, b) => b.bruto / Math.max(1, b.cuentas) - a.bruto / Math.max(1, a.cuentas)).slice(0, 5)
  }, [localidades])

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Localidades con deuda" value={fmtInt(localidades.length)} icon="🗺️" tone="primary" />
        <KpiCard
          label="Concentración top localidad"
          value={`${concentracion.toLocaleString('es-AR', { maximumFractionDigits: 1 })}%`}
          icon="🎯"
          tone="warning"
          sub={localidades[0]?.localidad}
        />
        <KpiCard
          label="Ticket medio por localidad"
          value={fmtMoney(localidades.length ? localidades.reduce((a, l) => a + l.bruto, 0) / localidades.length : 0)}
          icon="⚖️"
          tone="success"
        />
        <KpiCard
          label="Zonas con mayor fricción"
          value={fmtInt(friccion.length)}
          icon="🚧"
          tone="danger"
          sub={friccion.map((f) => f.localidad).join(', ') || '—'}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <Card title="Top 12 Localidades por Endeudamiento" subtitle="Deuda bruta (barras) vs. neta (línea sobre barra)" className="xl:col-span-3">
          <ResponsiveContainer width="100%" height={320}>
            <BarChart data={top12} layout="vertical" margin={{ top: 4, right: 12, bottom: 0, left: 12 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border-light dark:stroke-border-dark" horizontal={false} />
              <XAxis
                type="number"
                tickFormatter={fmtCompact}
                tick={{ fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                className="fill-mut-light dark:fill-mut-dark"
              />
              <YAxis
                type="category"
                dataKey="name"
                width={130}
                tick={{ fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                className="fill-mut-light dark:fill-mut-dark"
              />
              <Tooltip content={<LocTooltip />} cursor={{ fill: 'rgba(148,163,184,0.08)' }} />
              <Bar dataKey="bruto" name="Deuda bruta" fill={CHART_COLORS.saldoNeto} radius={[0, 4, 4, 0]} />
              <Bar dataKey="neto" name="Neto real" fill={CHART_COLORS.recuperos} radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Zonas con mayor fricción de cobro" subtitle="Saldo por cuenta (exposición relativa)" className="xl:col-span-2">
          <div className="space-y-2.5">
            {friccion.map((f, i) => {
              const pct = f.bruto > 0 ? Math.min(100, (f.bruto / Math.max(1, f.cuentas)) / 40000) : 0
              return (
                <button
                  key={f.localidad}
                  type="button"
                  onClick={() => setFocus(f.localidad)}
                  className="block w-full rounded-lg p-2 text-left transition hover:bg-card-2-light dark:hover:bg-card-2-dark"
                >
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="truncate font-medium">
                      {i + 1}. {f.localidad}
                    </span>
                    <span className="tabular-nums text-mut-light dark:text-mut-dark">
                      {fmtMoney(f.bruto / Math.max(1, f.cuentas))}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-border-light dark:bg-border-dark">
                    <div className="h-full rounded-full bg-danger-500" style={{ width: `${pct}%` }} />
                  </div>
                </button>
              )
            })}
          </div>
        </Card>
      </div>

      <Card
        title="Endeudamiento por Localidades y Zonas"
        subtitle="Filtros cruzados: rango, localidad, vendedor y marca disponibles en Command Center"
        bodyClassName="p-0"
      >
        <DataTable
          data={localidades}
          pageSize={10}
          rowKey={(r) => r.localidad}
          onRowClick={(r) => setFocus(r.localidad)}
          columns={[
            { key: 'localidad', label: 'Localidad', sortable: true },
            {
              key: 'cuentas',
              label: 'Cuentas',
              sortable: true,
              align: 'right',
              render: (r) => <span className="tabular-nums">{fmtInt(r.cuentas)}</span>,
            },
            {
              key: 'bruto',
              label: 'Deuda bruta',
              sortable: true,
              align: 'right',
              render: (r) => <span className="tabular-nums font-semibold">{fmtMoney(r.bruto)}</span>,
            },
            {
              key: 'acreedor',
              label: 'Saldos a favor',
              sortable: true,
              align: 'right',
              render: (r) => <span className="tabular-nums text-success-500">{fmtMoney(r.acreedor)}</span>,
            },
            {
              key: 'neto',
              label: 'Neto real',
              sortable: true,
              align: 'right',
              render: (r) => <span className="tabular-nums">{fmtMoney(r.neto)}</span>,
            },
          ]}
        />
      </Card>

      {focus && drillClients.length > 0 && (
        <Card
          title={`Clientes de ${focus}`}
          subtitle="Principales deudores de la localidad"
          right={<button type="button" className="btn-ghost" onClick={() => setFocus(null)}>✕</button>}
        >
          <DataTable
            data={drillClients}
            pageSize={8}
            rowKey={(r) => r.nro}
            columns={[
              { key: 'cliente', label: 'Cliente', sortable: true },
              {
                key: 'vendor',
                label: 'VEND',
                sortable: true,
                render: (r) => (r.vendor != null ? `VEND ${r.vendor}` : '—'),
              },
              {
                key: 'moraMax',
                label: 'Mora máx.',
                sortable: true,
                align: 'right',
                render: (r) => (
                  <span className={cls('tabular-nums', r.moraMax > 90 ? 'text-danger-500 font-semibold' : '')}>
                    {fmtInt(Math.round(r.moraMax))} d
                  </span>
                ),
              },
              {
                key: 'saldo',
                label: 'Saldo',
                sortable: true,
                align: 'right',
                render: (r) => <span className="tabular-nums font-semibold">{fmtMoney(r.saldo)}</span>,
              },
              {
                key: 'brands',
                label: 'Marcas',
                render: (r) => (
                  <div className="flex gap-1">
                    {r.brands.slice(0, 2).map((b) => (
                      <Badge key={b} tone="slate">{b}</Badge>
                    ))}
                    {r.brands.length > 2 && <Badge tone="slate">+{r.brands.length - 2}</Badge>}
                  </div>
                ),
              },
            ]}
          />
        </Card>
      )}
    </div>
  )
}
