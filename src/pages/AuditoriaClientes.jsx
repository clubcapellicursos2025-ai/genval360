import { useEffect, useMemo, useState } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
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

const ESTADO_TONE = { impago: 'red', parcial: 'amber', pagado: 'green', acreedor: 'indigo' }
const ESTADO_LABEL = { impago: 'Impaga', parcial: 'Pago parcial', pagado: 'Pagada', acreedor: 'Acreedora' }

export function AuditoriaClientes() {
  const { rows, refDate } = useData()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(null)
  const debounced = useDebounce(query, 250)

  const nroParam = searchParams.get('nro')

  useEffect(() => {
    if (!nroParam) {
      setSelected(null)
      return
    }
    const found = rows.find((r) => (r.nro || r.cliente).toString().toUpperCase() === nroParam.toUpperCase())
    if (found) setSelected({ nro: found.nro, cliente: found.cliente, localidad: found.localidad, vendor: found.vendor })
  }, [nroParam, rows])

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
    setSearchParams({ nro: String(row.nro) }, { replace: true })
  }

  const closeProfile = () => {
    setSelected(null)
    setSearchParams({}, { replace: true })
  }

  const pctBar = (v, total) => (total > 0 ? (v / total) * 100 : 0)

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
            <button type="button" className="btn-ghost" onClick={closeProfile}>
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
                  {profile.cuit && <> · CUIT <span className="font-mono">{profile.cuit}</span></>}
                  {profile.vendor != null && ` · VEND ${profile.vendor}`}
                </p>
              </div>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => navigate(`/aprobacion-pedidos?nro=${encodeURIComponent(profile.nro)}`)}
              >
                ✅ Evaluar pedido
              </button>
              <RiskBadge risk={profile.riesgo} />
              {profile.creditor && <Badge tone="indigo">NC / Anticipo pendiente de imputación</Badge>}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 xl:grid-cols-6">
            <KpiCard label="Deuda Bruta" value={fmtMoney(profile.bruto)} icon="💼" tone="primary" />
            <KpiCard label="Neto Real" value={fmtMoney(profile.neto)} icon="🎯" tone="success" />
            <KpiCard
              label="% Cobrado"
              value={fmtInt(profile.pctCobrado) + '%'}
              icon="💵"
              tone="neutral"
              sub={`${fmtMoney(profile.cobrado)} de ${fmtMoney(profile.emitido)}`}
            />
            <KpiCard
              label="Mora (desde vto.)"
              value={`${fmtInt(Math.round(profile.moraMax))} d`}
              icon="⏳"
              tone={profile.moraMax > 90 ? 'danger' : 'neutral'}
            />
            <KpiCard
              label="Antigüedad (desde venta)"
              value={`${fmtInt(Math.round(profile.moraVentaMax))} d`}
              icon="🕰️"
              tone={profile.moraVentaMax > 120 ? 'danger' : 'neutral'}
            />
            <KpiCard
              label="Último Pago"
              value={profile.ultpag ? fmtDate(profile.ultpag) : 'Nunca'}
              icon="📅"
              tone="neutral"
              sub={profile.diasSinPago != null ? `hace ${fmtInt(profile.diasSinPago)} d` : 'sin pagos registrados'}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <Card title="Aging del Cliente (desde vencimiento)">
              <div className="space-y-2.5">
                {AGING_BUCKETS.map((b) => {
                  const v = profile.buckets[b.key] || 0
                  const pct = pctBar(v, profile.bruto)
                  return <StatBar key={b.key} label={b.label} value={fmtMoney(v)} pct={pct} color={b.color} />
                })}
              </div>
            </Card>

            <Card title="Antigüedad desde la venta">
              <div className="space-y-2.5">
                {AGING_BUCKETS.map((b) => {
                  const v = profile.bucketsVenta[b.key] || 0
                  const pct = pctBar(v, profile.bruto)
                  return <StatBar key={b.key} label={b.label} value={fmtMoney(v)} pct={pct} color={b.color} />
                })}
              </div>
            </Card>

            <div className="space-y-4">
              <Card title="Deuda por Marca de Origen">
                <div className="space-y-3">
                  {profile.brands.length ? (
                    profile.brands.map((b) => {
                      const pct = pctBar(b.bruto, profile.bruto)
                      return (
                        <StatBar
                          key={b.brand}
                          label={`${b.brand} · ${b.comprobantes} comprobantes`}
                          value={fmtMoney(b.bruto)}
                          pct={pct}
                          color="#21815F"
                        />
                      )
                    })
                  ) : (
                    <p className="text-sm text-mut-light dark:text-mut-dark">Sin deuda activa.</p>
                  )}
                </div>
              </Card>

              <Card title="Estado de sus comprobantes">
                <div className="flex flex-wrap gap-2">
                  {Object.entries(profile.estados).map(([k, v]) => (
                    <Badge key={k} tone={ESTADO_TONE[k]}>
                      {ESTADO_LABEL[k]}: {fmtInt(v)}
                    </Badge>
                  ))}
                </div>
              </Card>
            </div>
          </div>

          <Card title={`Comprobantes asociados (${profile.cbts.length})`} subtitle="Emisión · vencimiento · pagos parciales · saldo · recargos" bodyClassName="p-0">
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
                  key: 'moraVenta',
                  label: 'Días desde venta',
                  sortable: true,
                  align: 'right',
                  render: (r) => <span className="tabular-nums text-mut-light dark:text-mut-dark">{fmtInt(r.moraVenta)} d</span>,
                },
                {
                  key: 'mora',
                  label: 'Mora vto.',
                  sortable: true,
                  align: 'right',
                  render: (r) => <span className={cls('tabular-nums font-semibold', r.mora > 90 ? 'text-danger-500' : '')}>{fmtInt(r.mora)} d</span>,
                },
                { key: 'importe', label: 'Importe', sortable: true, align: 'right', render: (r) => <span className="tabular-nums">{fmtMoney(r.importe)}</span> },
                { key: 'pagos', label: 'Pagado', sortable: true, align: 'right', render: (r) => <span className="tabular-nums text-success-500">{fmtMoney(r.pagos)}</span> },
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
                { key: 'recargo', label: 'Recargo', sortable: true, align: 'right', render: (r) => (r.recargo ? <span className="tabular-nums text-warning-500">{fmtMoney(r.recargo)}</span> : '—') },
                {
                  key: 'estado',
                  label: 'Estado',
                  sortable: true,
                  render: (r) => <Badge tone={ESTADO_TONE[r.estado]}>{ESTADO_LABEL[r.estado]}</Badge>,
                },
                { key: 'ultpag', label: 'Últ. pago', render: (r) => (r.ultpag ? fmtDate(r.ultpag) : '—') },
              ]}
            />
          </Card>
        </div>
      )}
    </div>
  )
}
