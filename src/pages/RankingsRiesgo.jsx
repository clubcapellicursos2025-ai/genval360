import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useData } from '../lib/data.jsx'
import { Card } from '../components/ui/Card.jsx'
import { KpiCard } from '../components/ui/KpiCard.jsx'
import { Badge, RiskBadge } from '../components/ui/Badge.jsx'
import { DataTable } from '../components/ui/DataTable.jsx'
import { StatBar } from '../components/ui/StatBar.jsx'
import { topDeudores, riskSegments, cuentasAcreedoras } from '../lib/genval/metrics.js'
import { RISK_SEGMENTS } from '../lib/genval/schema.js'
import { fmtMoney, fmtInt, cls } from '../lib/format.js'

const bucketTone = (mora) =>
  mora > 150 ? 'red' : mora > 90 ? 'red' : mora > 60 ? 'amber' : mora > 30 ? 'amber' : 'slate'

export function RankingsRiesgo() {
  const { rows, refDate, derived } = useData()
  const navigate = useNavigate()
  const [tab, setTab] = useState('deudores')

  const top = useMemo(() => topDeudores(rows, refDate, { limit: 100 }), [rows, refDate])
  const acreedoras = useMemo(() => cuentasAcreedoras(rows, refDate), [rows, refDate])
  const risk = useMemo(() => riskSegments(rows, refDate), [rows, refDate])
  const totalBruto = derived?.portfolio.totalBruto || 0

  const criticos = top.filter((t) => t.moraMax > 90).length
  const maxSaldo = top[0]?.saldo || 0

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Mayor exposición individual" value={fmtMoney(maxSaldo)} icon="👑" tone="danger" sub={top[0]?.cliente} />
        <KpiCard label="Deudores críticos (>90d)" value={fmtInt(criticos)} icon="🚨" tone="danger" sub="De los 100 con mayor saldo" />
        <KpiCard
          label="Cuentas acreedoras (NC)"
          value={fmtInt(acreedoras.length)}
          icon="↩️"
          tone="warning"
          sub={`${fmtMoney(acreedoras.reduce((a, c) => a + Math.abs(c.saldo), 0))} por imputar`}
        />
        <KpiCard
          label="Incobrables crónicos"
          value={fmtInt(risk.find((r) => r.key === 'incobrable')?.cuentas || 0)}
          icon="⛔"
          tone="danger"
          sub={fmtMoney(risk.find((r) => r.key === 'incobrable')?.bruto || 0)}
        />
      </div>

      <Card title="Segmentación de Riesgo">
        <div className="space-y-3">
          {risk.map((seg) => {
            const s = RISK_SEGMENTS.find((x) => x.key === seg.key)
            const pct = totalBruto > 0 ? (seg.bruto / totalBruto) * 100 : 0
            return (
              <StatBar key={seg.key} label={`${s?.label || seg.key} · ${fmtInt(seg.cuentas)} cuentas`} value={fmtMoney(seg.bruto)} pct={pct} color={s?.color} />
            )
          })}
        </div>
      </Card>

      <div className="flex gap-1.5">
        <button
          type="button"
          className={cls('chip px-4 py-2', tab === 'deudores' ? 'bg-primary-500 text-white' : 'bg-card-2-light dark:bg-card-2-dark')}
          onClick={() => setTab('deudores')}
        >
          📈 Top 100 Deudores Críticos
        </button>
        <button
          type="button"
          className={cls('chip px-4 py-2', tab === 'acreedoras' ? 'bg-primary-500 text-white' : 'bg-card-2-light dark:bg-card-2-dark')}
          onClick={() => setTab('acreedoras')}
        >
          🔄 Cuentas Acreedoras y Saldos Atípicos
        </button>
      </div>

      {tab === 'deudores' ? (
        <Card
          title="Top 100 Deudores Críticos"
          subtitle="Ordenados de mayor a menor exposición de riesgo · click para abrir el perfil 360°"
          bodyClassName="p-0"
        >
          <DataTable
            data={top}
            pageSize={12}
            rowKey={(r) => r.nro}
            onRowClick={(r) => navigate(`/clientes?nro=${encodeURIComponent(r.nro)}`)}
            columns={[
              {
                key: 'saldo',
                label: '#',
                sortable: false,
                align: 'right',
                render: (_r, i) => <span className="tabular-nums text-mut-light dark:text-mut-dark">{fmtInt(i + 1)}</span>,
              },
              { key: 'cliente', label: 'Cliente', sortable: true },
              { key: 'localidad', label: 'Localidad', sortable: true },
              {
                key: 'vendor',
                label: 'VEND',
                sortable: true,
                render: (r) => (r.vendor != null ? `VEND ${r.vendor}` : '—'),
              },
              {
                key: 'brands',
                label: 'Marcas',
                sortable: false,
                render: (r) => (
                  <div className="flex gap-1">
                    {r.brands.slice(0, 2).map((b) => (
                      <Badge key={b} tone="slate">{b}</Badge>
                    ))}
                    {r.brands.length > 2 && <Badge tone="slate">+{r.brands.length - 2}</Badge>}
                  </div>
                ),
              },
              {
                key: 'moraMax',
                label: 'Mora máx.',
                sortable: true,
                align: 'right',
                render: (r) => <Badge tone={bucketTone(r.moraMax)}>{fmtInt(Math.round(r.moraMax))} d</Badge>,
              },
              {
                key: 'saldo',
                label: 'Saldo bruto',
                sortable: true,
                align: 'right',
                render: (r) => <span className="tabular-nums font-semibold">{fmtMoney(r.bruto)}</span>,
              },
              {
                key: 'saldoNeto',
                label: 'Saldo neto',
                sortable: true,
                align: 'right',
                render: (r) => (
                  <span className={cls('tabular-nums font-semibold', r.saldo < 0 ? 'text-success-500' : 'text-danger-500')}>
                    {fmtMoney(r.saldo)}
                  </span>
                ),
              },
            ]}
          />
        </Card>
      ) : (
        <Card
          title="Cuentas Acreedoras · Saldos Atípicos"
          subtitle="Notas de crédito, sobrepagos o anticipos pendientes de imputación · click para abrir el perfil 360°"
          bodyClassName="p-0"
        >
          <DataTable
            data={acreedoras}
            pageSize={12}
            rowKey={(r) => r.nro}
            onRowClick={(r) => navigate(`/clientes?nro=${encodeURIComponent(r.nro)}`)}
            columns={[
              { key: 'cliente', label: 'Cliente', sortable: true },
              { key: 'localidad', label: 'Localidad', sortable: true },
              {
                key: 'vendor',
                label: 'VEND',
                sortable: true,
                render: (r) => (r.vendor != null ? `VEND ${r.vendor}` : '—'),
              },
              {
                key: 'acreedor',
                label: 'Saldo a favor',
                sortable: true,
                align: 'right',
                render: (r) => <span className="tabular-nums font-semibold text-success-500">-{fmtMoney(r.acreedor)}</span>,
              },
              {
                key: 'alert',
                label: 'Alerta',
                render: () => <Badge tone="indigo">NC pendiente de imputación</Badge>,
              },
            ]}
          />
        </Card>
      )}
    </div>
  )
}
