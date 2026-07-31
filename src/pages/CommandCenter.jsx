import { useMemo } from 'react'
import { useData } from '../lib/data.jsx'
import { useFilters } from '../hooks/useFilters.js'
import { FilterBar } from '../components/ui/FilterBar.jsx'
import { KpiCard } from '../components/ui/KpiCard.jsx'
import { Card } from '../components/ui/Card.jsx'
import { StatBar } from '../components/ui/StatBar.jsx'
import { AgingDonut } from '../components/charts/AgingDonut.jsx'
import { TrendLine } from '../components/charts/TrendLine.jsx'
import { Badge } from '../components/ui/Badge.jsx'
import { DataTable } from '../components/ui/DataTable.jsx'
import { computePortfolio, byBrand, riskSegments, topDeudores, monthlyTrend } from '../lib/genval/metrics.js'
import { RISK_SEGMENTS } from '../lib/genval/schema.js'
import { fmtMoney, fmtPct, fmtInt, fmtDate, cls } from '../lib/format.js'

export function CommandCenter() {
  const { rows, refDate, meta, source } = useData()
  const { filters, set, reset, options, filteredRows, activeCount } = useFilters(rows)

  const derived = useMemo(() => {
    if (!filteredRows.length) return null
    return {
      portfolio: computePortfolio(filteredRows, refDate),
      byBrand: byBrand(filteredRows, refDate),
      risk: riskSegments(filteredRows, refDate),
      top: topDeudores(filteredRows, refDate, { limit: 8 }),
      trend: monthlyTrend(filteredRows, refDate),
    }
  }, [filteredRows, refDate])

  if (!derived) return null
  const { portfolio, byBrand: brands, risk, top, trend } = derived
  const tono = (v) => (v > 0 ? 'text-danger-500' : 'text-success-500')

  return (
    <div className="space-y-4">
      <FilterBar options={options} filters={filters} set={set} reset={reset} activeCount={activeCount} />

      {source === 'archivo' && meta && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-primary-300/50 bg-primary-50 px-3 py-2 text-xs text-primary-700 dark:border-primary-700/40 dark:bg-primary-900/20 dark:text-primary-300">
          <span>📄</span>
          <span className="font-medium">{meta.archivo}</span>
          <span>· {fmtInt(meta.registros)} comprobantes</span>
          <span>· {fmtInt(meta.clientes)} clientes</span>
          {meta.marcas && meta.marcas.length > 0 && <span>· {meta.marcas.join(' · ')}</span>}
          <span>· ref. {fmtDate(refDate)}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Deuda Total Activa (Bruta)"
          value={fmtMoney(portfolio.totalBruto)}
          icon="💰"
          tone="primary"
          sub={`${fmtInt(portfolio.cuentas)} cuentas · ${fmtInt(portfolio.totalComprobantes)} comprobantes`}
        />
        <KpiCard
          label="Neto Real a Cobrar"
          value={fmtMoney(portfolio.netoReal)}
          icon="🎯"
          tone="success"
          sub="Deuda bruta menos saldos a favor"
        />
        <KpiCard
          label="Saldos a Favor (Acreedores)"
          value={fmtMoney(portfolio.acreedor)}
          icon="↩️"
          tone="warning"
          sub="Notas de crédito / anticipos por imputar"
        />
        <KpiCard
          label="Índice de Morosidad Crítica"
          value={fmtPct(portfolio.morosidadCriticaPct)}
          icon="🚨"
          tone={portfolio.morosidadCriticaPct > 30 ? 'danger' : 'warning'}
          sub="Cartera con más de 90 días de atraso"
        />
        <KpiCard
          label="Ticket Promedio de Atraso"
          value={`${fmtInt(Math.round(portfolio.ticketPromedio))} días`}
          icon="⏱️"
          tone="neutral"
          sub="Promedio ponderado por saldo"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card
          title="Aging of Debt · Antigüedad Global"
          subtitle={`Referencia: ${fmtDate(refDate)}`}
          className="xl:col-span-2"
        >
          <AgingDonut buckets={portfolio.buckets} acreedor={portfolio.acreedor} />
        </Card>

        <Card title="Matriz de Riesgo de Clientes">
          <div className="space-y-3">
            {risk.map((seg) => {
              const s = RISK_SEGMENTS.find((x) => x.key === seg.key)
              const pct = portfolio.totalBruto > 0 ? (seg.bruto / portfolio.totalBruto) * 100 : 0
              return (
                <StatBar
                  key={seg.key}
                  label={`${s?.label || seg.key} · ${fmtInt(seg.cuentas)} cuentas`}
                  value={fmtMoney(seg.bruto)}
                  pct={pct}
                  color={s?.color}
                />
              )
            })}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card
          title="Tendencia Mensual"
          subtitle="Emisiones, recuperos y saldo neto"
          className="xl:col-span-2"
        >
          <TrendLine data={trend} />
        </Card>

        <Card title="Deuda por Marca de Origen">
          <div className="space-y-3">
            {brands.slice(0, 6).map((b) => {
              const pct = portfolio.totalBruto > 0 ? (b.bruto / portfolio.totalBruto) * 100 : 0
              const tone = {
                KEYNORT: '#6366f1',
                WELLA: '#f43f5e',
                "L'OREAL": '#0ea5e9',
                FULLSTO: '#f59e0b',
                FARMAVI: '#10b981',
                SOW: '#8b5cf6',
              }
              return (
                <StatBar
                  key={b.brand}
                  label={`${b.brand} · ${fmtInt(b.comprobantes)} cbtes`}
                  value={fmtMoney(b.bruto)}
                  pct={pct}
                  color={tone[b.brand] || '#94a3b8'}
                />
              )
            })}
          </div>
        </Card>
      </div>

      <Card
        title="Top 8 Deudores Críticos"
        subtitle="Mayor exposición de riesgo"
        right={
          <span className={cls('chip', 'bg-danger-100 text-danger-700 dark:bg-danger-900/40 dark:text-danger-300')}>
            🚨 {fmtInt(top.filter((t) => t.moraMax > 90).length)} críticos
          </span>
        }
      >
        <DataTable
          data={top}
          pageSize={8}
          rowKey={(r) => r.nro}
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
              key: 'moraMax',
              label: 'Mora máx.',
              sortable: true,
              align: 'right',
              render: (r) => (
                <span className={cls(r.moraMax > 90 ? 'text-danger-500 font-semibold' : 'text-mut-light dark:text-mut-dark')}>
                  {fmtInt(Math.round(r.moraMax))} d
                </span>
              ),
            },
            {
              key: 'saldo',
              label: 'Saldo',
              sortable: true,
              align: 'right',
              render: (r) => <span className={tono(r.saldo)}>{fmtMoney(r.saldo)}</span>,
            },
          ]}
        />
      </Card>
    </div>
  )
}
