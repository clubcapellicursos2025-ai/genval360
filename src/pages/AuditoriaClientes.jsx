import { useMemo, useState } from 'react'
import { useData } from '../lib/data.jsx'
import { useDebounce } from '../hooks/useCrm.js'
import { Card } from '../components/ui/Card.jsx'
import { Badge, RiskBadge } from '../components/ui/Badge.jsx'
import { DataTable } from '../components/ui/DataTable.jsx'
import { KpiCard } from '../components/ui/KpiCard.jsx'
import { StatBar, EmptyState } from '../components/ui/StatBar.jsx'
import { clientProfile } from '../lib/genval/metrics.js'
import { AGING_BUCKETS } from '../lib/genval/schema.js'
import { fmtMoney, fmtDate, fmtInt, cls } from '../lib/format.js'

export function AuditoriaClientes() {
  const { rows, refDate } = useData()
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(null)
  const debounced = useDebounce(query, 250)

  const clientes = useMemo(() => {
    const map = new Map()
    for (const r of rows) {
      const key = r.nro || r.cliente
      if (!map.has(key)) {
        map.set(key, {
          nro: key,
          cliente: r.cliente,
          localidad: r.localidad,
          domicilio: r.domicilio,
          vendor: r.vendor,
          saldo: 0,
          creditor: false,
        })
      }
      const c = map.get(key)
      c.saldo += r.saldo
      if (r.creditor) c.creditor = true
    }
    return [...map.values()].map((c) => ({ ...c, saldo: Math.round(c.saldo * 100) / 100 }))
  }, [rows])

  const results = useMemo(() => {
    const q = debounced.trim().toLowerCase()
    if (!q) return []
    return clientes.filter(
      (c) =>
        c.cliente.toLowerCase().includes(q) ||
        String(c.nro).toLowerCase().includes(q) ||
        c.localidad.toLowerCase().includes(q)
    )
  }, [clientes, debounced])

  const profile = useMemo(() => {
    if (!selected) return null
    const scoped = rows.filter((r) => (r.nro || r.cliente) === selected.nro)
    return clientProfile(scoped, refDate)
  }, [selected, rows, refDate])

  const selectClient = (row) => {
    setSelected(row)
    setQuery('')
  }

  return (
    <div className="space-y-4">
      <Card title="Buscador de Clientes 360°" subtitle="Perfil multimarca instantáneo con todas las facturas asociadas">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mut-light dark:text-mut-dark">
              🔍
            </span>
            <input
              className="input pl-9"
              placeholder="Buscar por cliente, cuenta (Nro.) o localidad — ej. Joguina, Limp Todo…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
            />
          </div>
          {selected && (
            <button type="button" className="btn-ghost" onClick={() => setSelected(null)}>
              ✕ Cerrar perfil
            </button>
          )}
        </div>

        {!selected && (
          <div className="mt-4">
            {debounced ? (
              <DataTable
                data={results.slice(0, 100)}
                pageSize={8}
                rowKey={(r) => r.nro}
                onRowClick={selectClient}
                emptyText="No se encontraron clientes con ese criterio"
                columns={[
                  { key: 'cliente', label: 'Cliente', sortable: true },
                  {
                    key: 'nro',
                    label: 'Nro. cuenta',
                    sortable: true,
                    render: (r) => <span className="font-mono text-xs">{r.nro}</span>,
                  },
                  { key: 'localidad', label: 'Localidad', sortable: true },
                  {
                    key: 'vendor',
                    label: 'VEND',
                    sortable: true,
                    render: (r) => (r.vendor != null ? `VEND ${r.vendor}` : '—'),
                  },
                  {
                    key: 'saldo',
                    label: 'Saldo',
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
            ) : (
              <EmptyState
                icon="🔍"
                title="Escribe para auditar un cliente"
                hint={`${clientes.length.toLocaleString('es-AR')} cuentas activas en el universo GENVAL (Keynort, Wella, L'Oréal, Fullsto, Farmavi, SOW)`}
              />
            )}
          </div>
        )}
      </Card>

      {selected && profile && (
        <div className="space-y-4">
          <div className="card p-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="grid h-12 w-12 place-items-center rounded-xl bg-primary-500/10 text-lg font-bold text-primary-600 dark:text-primary-300">
                {profile.cliente.slice(0, 2)}
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-lg font-bold">{profile.cliente}</h2>
                <p className="text-xs text-mut-light dark:text-mut-dark">
                  Nro. <span className="font-mono">{profile.nro}</span> · {profile.localidad} · {profile.domicilio}
                  {profile.vendor != null && ` · VEND ${profile.vendor}`}
                </p>
              </div>
              <RiskBadge risk={profile.riesgo} />
              {profile.creditor && <Badge tone="indigo">NC / Anticipo pendiente de imputación</Badge>}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
            <KpiCard label="Deuda Bruta" value={fmtMoney(profile.bruto)} icon="💼" tone="primary" />
            <KpiCard label="Neto Real" value={fmtMoney(profile.neto)} icon="🎯" tone="success" />
            <KpiCard label="Saldos a Favor" value={fmtMoney(profile.acreedor)} icon="↩️" tone="warning" />
            <KpiCard label="Mora Máxima" value={`${fmtInt(Math.round(profile.moraMax))} d`} icon="⏳" tone={profile.moraMax > 90 ? 'danger' : 'neutral'} />
            <KpiCard label="Último Pago" value={profile.ultpag ? fmtDate(profile.ultpag) : '—'} icon="📅" tone="neutral" />
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <Card title="Aging del Cliente">
              <div className="space-y-2.5">
                {AGING_BUCKETS.map((b) => {
                  const v = profile.buckets[b.key] || 0
                  const pct = profile.bruto > 0 ? (v / profile.bruto) * 100 : 0
                  return <StatBar key={b.key} label={b.label} value={fmtMoney(v)} pct={pct} color={b.color} />
                })}
              </div>
            </Card>

            <Card title="Deuda por Marca de Origen" className="xl:col-span-2">
              <div className="space-y-3">
                {profile.brands.length ? (
                  profile.brands.map((b) => {
                    const pct = profile.bruto > 0 ? (b.bruto / profile.bruto) * 100 : 0
                    return (
                      <StatBar
                        key={b.brand}
                        label={`${b.brand} · ${b.comprobantes} comprobantes`}
                        value={fmtMoney(b.bruto)}
                        pct={pct}
                        color="#6366f1"
                      />
                    )
                  })
                ) : (
                  <p className="text-sm text-mut-light dark:text-mut-dark">Sin deuda activa.</p>
                )}
              </div>
            </Card>
          </div>

          <Card title={`Comprobantes asociados (${profile.cbts.length})`} subtitle="Facturas, pagos parciales y saldo exacto pendiente" bodyClassName="p-0">
            <DataTable
              data={profile.cbts}
              pageSize={8}
              rowKey={(r) => r.cbt}
              columns={[
                {
                  key: 'cbt',
                  label: 'CPBT',
                  sortable: true,
                  render: (r) => <span className="font-mono text-xs">{r.cbt}</span>,
                },
                {
                  key: 'brand',
                  label: 'Marca',
                  sortable: true,
                  render: (r) => <Badge tone="slate">{r.brand}</Badge>,
                },
                { key: 'fecha', label: 'Emisión', sortable: true, render: (r) => fmtDate(r.fecha) },
                { key: 'vecmto', label: 'Vencimiento', sortable: true, render: (r) => fmtDate(r.vecmto) },
                {
                  key: 'mora',
                  label: 'Mora',
                  sortable: true,
                  align: 'right',
                  render: (r) => <span className="tabular-nums">{fmtInt(r.mora)} d</span>,
                },
                { key: 'importe', label: 'Importe', sortable: true, align: 'right', render: (r) => <span className="tabular-nums">{fmtMoney(r.importe)}</span> },
                { key: 'pagos', label: 'Pagos/Créditos', sortable: true, align: 'right', render: (r) => <span className="tabular-nums text-success-500">{fmtMoney(r.pagos)}</span> },
                {
                  key: 'saldo',
                  label: 'Saldo',
                  sortable: true,
                  align: 'right',
                  render: (r) => (
                    <span className={cls('tabular-nums font-semibold', r.saldo < 0 ? 'text-success-500' : 'text-danger-500')}>
                      {fmtMoney(r.saldo)}
                    </span>
                  ),
                },
                { key: 'fp', label: 'FP', render: (r) => <Badge tone="slate">{r.fp}</Badge> },
                { key: 'ultpag', label: 'Últ. pago', render: (r) => (r.ultpag ? fmtDate(r.ultpag) : '—') },
              ]}
            />
          </Card>
        </div>
      )}
    </div>
  )
}
