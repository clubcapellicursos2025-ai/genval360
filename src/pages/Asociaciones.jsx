import { useMemo, useState } from 'react'
import { useData } from '../lib/data.jsx'
import { useCatalog } from '../lib/catalog.jsx'
import { Card } from '../components/ui/Card.jsx'
import { KpiCard } from '../components/ui/KpiCard.jsx'
import { Badge } from '../components/ui/Badge.jsx'
import { DataTable } from '../components/ui/DataTable.jsx'
import { clientVendors, vendorClients, clientVendorMatrix, vendorSummary } from '../lib/genval/relaciones.js'
import { fmtMoney, fmtInt, fmtDate, cls } from '../lib/format.js'

const facturaCols = [
  { key: 'cbt', label: 'CPBT', render: (f) => <span className="tabular-nums font-medium">{f.cbt}</span> },
  { key: 'fecha', label: 'Fecha', render: (f) => <span className="text-xs">{fmtDate(f.fecha)}</span> },
  { key: 'vecmto', label: 'Vto.', render: (f) => <span className="text-xs">{fmtDate(f.vecmto)}</span> },
  { key: 'brand', label: 'Marca', render: (f) => <Badge tone="slate">{f.brand || '—'}</Badge> },
  { key: 'importe', label: 'Importe', align: 'right', render: (f) => <span className="tabular-nums">{fmtMoney(f.importe)}</span> },
  { key: 'pagos', label: 'Pagos', align: 'right', render: (f) => <span className="tabular-nums text-success-500">{fmtMoney(f.pagos)}</span> },
  { key: 'saldo', label: 'Saldo', align: 'right', render: (f) => <span className="tabular-nums font-semibold">{fmtMoney(f.saldo)}</span> },
  { key: 'mora', label: 'Mora', align: 'right', render: (f) => <Badge tone={f.mora > 90 ? 'red' : f.mora > 60 ? 'amber' : 'slate'}>{fmtInt(Math.round(f.mora))} d</Badge> },
]

function FacturasPanel({ facturas, title }) {
  return (
    <Card title={title} subtitle={`${fmtInt(facturas.length)} facturas`} bodyClassName="p-0 h-80">
      <DataTable columns={facturaCols} data={facturas} pageSize={10} rowKey={(f) => `x${f.cbt}`} emptyText="Sin facturas" />
    </Card>
  )
}

export function Asociaciones() {
  const { rows, refDate } = useData()
  const { vendedores: catVendedores } = useCatalog()

  const [mode, setMode] = useState('cliente')
  const [qCli, setQCli] = useState('')
  const [cliNro, setCliNro] = useState(null)
  const [vendSel, setVendSel] = useState(null)
  const [openFact, setOpenFact] = useState(null)

  const matriz = useMemo(() => clientVendorMatrix(rows, refDate), [rows, refDate])
  const codigos = useMemo(
    () => [...new Set(rows.map((r) => r.vendor).filter((v) => v != null))].sort((a, b) => a - b),
    [rows]
  )
  const vendors = useMemo(() => vendorSummary(rows, refDate), [rows, refDate])

  const clientList = useMemo(
    () =>
      matriz
        .map((c) => ({ nro: c.nro, cliente: c.cliente, localidad: c.localidad, nVend: c.vendors.length, saldo: c.saldo }))
        .sort((a, b) => String(a.nro).localeCompare(String(b.nro), 'es', { numeric: true })),
    [matriz]
  )

  const matches = useMemo(() => {
    const q = qCli.trim().toLowerCase()
    if (!q) return []
    return clientList
      .filter((c) => c.cliente?.toLowerCase().includes(q) || String(c.nro).includes(q))
      .slice(0, 20)
  }, [qCli, clientList])

  const clienteDetail = useMemo(
    () => (cliNro != null ? clientVendors(rows, refDate, cliNro) : null),
    [cliNro, rows, refDate]
  )

  const vendClients = useMemo(
    () => (vendSel != null ? vendorClients(rows, refDate, vendSel) : []),
    [vendSel, rows, refDate]
  )

  const vendNombre = (code) => {
    if (code == null) return 'Sin vendedor'
    const v = catVendedores.find((x) => x.codigo === code)
    return v ? [v.apellido, v.nombre].filter(Boolean).join(' ') || `VEND ${code}` : `VEND ${code}`
  }

  const multi = matriz.filter((c) => c.vendors.length > 1)
  const avgVend = matriz.length ? (matriz.reduce((a, c) => a + c.vendors.length, 0) / matriz.length).toFixed(2) : '0'

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1.5 rounded-xl border border-border-light/70 p-1 dark:border-border-dark/70">
          <button
            type="button"
            onClick={() => setMode('cliente')}
            className={cls('rounded-lg px-3 py-1.5 text-sm font-medium transition', mode === 'cliente' ? 'bg-primary-500 text-white shadow-glow' : 'text-mut-light dark:text-mut-dark hover:bg-card-2-light dark:hover:bg-card-2-dark')}
          >
            Por cliente
          </button>
          <button
            type="button"
            onClick={() => setMode('vendedor')}
            className={cls('rounded-lg px-3 py-1.5 text-sm font-medium transition', mode === 'vendedor' ? 'bg-primary-500 text-white shadow-glow' : 'text-mut-light dark:text-mut-dark hover:bg-card-2-light dark:hover:bg-card-2-dark')}
          >
            Por vendedor
          </button>
          <button
            type="button"
            onClick={() => setMode('matriz')}
            className={cls('rounded-lg px-3 py-1.5 text-sm font-medium transition', mode === 'matriz' ? 'bg-primary-500 text-white shadow-glow' : 'text-mut-light dark:text-mut-dark hover:bg-card-2-light dark:hover:bg-card-2-dark')}
          >
            Matriz de relaciones
          </button>
        </div>
        <span className="text-xs text-mut-light dark:text-mut-dark">
          {fmtInt(clientList.length)} clientes · {fmtInt(codigos.length)} vendedores
        </span>
      </div>

      {mode === 'cliente' && (
        <>
          <Card title="Buscar cliente" subtitle="Escribí nombre, razón social o número para ver quiénes le vendieron y sus facturas">
            <div className="relative">
              <input
                type="search"
                className="input w-full"
                placeholder="Buscar cliente…"
                value={qCli}
                onChange={(e) => setQCli(e.target.value)}
              />
              {matches.length > 0 && (
                <ul className="absolute z-20 mt-1 max-h-72 w-full overflow-y-auto rounded-xl border border-border-light bg-card-light shadow-card dark:border-border-dark dark:bg-card-dark">
                  {matches.map((c) => (
                    <li key={c.nro}>
                      <button
                        type="button"
                        className="flex w-full items-center justify-between gap-2 px-4 py-2 text-left text-sm transition hover:bg-card-2-light dark:hover:bg-card-2-dark"
                        onClick={() => {
                          setCliNro(c.nro)
                          setQCli('')
                          setOpenFact(null)
                        }}
                      >
                        <span className="min-w-0 truncate">
                          <span className="font-medium">{c.cliente}</span>
                          <span className="ml-2 text-xs text-mut-light dark:text-mut-dark">{c.localidad}</span>
                        </span>
                        <span className="flex items-center gap-2">
                          {c.nVend > 1 && <Badge tone="amber">{c.nVend} vendedores</Badge>}
                          <span className="tabular-nums text-xs text-mut-light dark:text-mut-dark">{c.nro}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>

          {cliNro == null && (
            <Card title="Clientes atendidos por más de un vendedor" subtitle="Hacé clic en una fila para abrir su detalle">
              <DataTable
                data={multi.sort((a, b) => b.saldo - a.saldo).slice(0, 30)}
                pageSize={10}
                rowKey={(c) => `m${c.nro}`}
                onRowClick={(c) => setCliNro(c.nro)}
                columns={[
                  { key: 'cliente', label: 'Cliente', render: (c) => <span className="font-medium">{c.cliente}</span> },
                  { key: 'nro', label: 'Nro', width: '80px' },
                  {
                    key: 'vendors',
                    label: 'Vendedores',
                    render: (c) => (
                      <div className="flex flex-wrap gap-1">
                        {c.vendors.map((v) => (
                          <Badge key={v.vendor} tone="indigo">VEND {v.vendor ?? 'SIN'}</Badge>
                        ))}
                      </div>
                    ),
                  },
                  { key: 'saldo', label: 'Deuda', align: 'right', render: (c) => <span className="tabular-nums font-semibold">{fmtMoney(c.saldo)}</span> },
                ]}
              />
            </Card>
          )}

          {clienteDetail && (
            <>
              <Card
                title={`${clienteDetail.cliente || clienteDetail.nro}`}
                subtitle={`${clienteDetail.nro} · ${clienteDetail.localidad || '—'}${clienteDetail.cuit ? ` · CUIT ${clienteDetail.cuit}` : ''}${clienteDetail.domicilio ? ` · ${clienteDetail.domicilio}` : ''}`}
                right={<button type="button" className="btn-ghost" onClick={() => setCliNro(null)}>✕</button>}
              >
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <KpiCard label="Vendido total" value={fmtMoney(clienteDetail.importe)} icon="🧾" tone="primary" />
                  <KpiCard label="Cobrado total" value={fmtMoney(clienteDetail.pagos)} icon="💵" tone="success" />
                  <KpiCard label="Deuda actual" value={fmtMoney(clienteDetail.saldo)} icon="💳" tone="danger" />
                  <KpiCard label="Facturas" value={fmtInt(clienteDetail.cbts)} icon="📄" tone="warning" />
                </div>
              </Card>

              <Card title="Vendedores que le vendieron" subtitle="Hacé clic en un vendedor para ver sus facturas">
                <DataTable
                  data={clienteDetail.vendors}
                  pageSize={10}
                  rowKey={(v) => `v${v.vendor}`}
                  onRowClick={(v) => setOpenFact(openFact === `c:${v.vendor}` ? null : `c:${v.vendor}`)}
                  columns={[
                    {
                      key: 'vendor',
                      label: 'Vendedor',
                      render: (v) => (
                        <span className="font-medium">
                          VEND {v.vendor ?? 'SIN'} · {vendNombre(v.vendor)}
                        </span>
                      ),
                    },
                    { key: 'cbts', label: 'Facturas', align: 'right', render: (v) => <span className="tabular-nums">{fmtInt(v.cbts)}</span> },
                    { key: 'importe', label: 'Vendido', align: 'right', render: (v) => <span className="tabular-nums">{fmtMoney(v.importe)}</span> },
                    { key: 'pagos', label: 'Cobrado', align: 'right', render: (v) => <span className="tabular-nums text-success-500">{fmtMoney(v.pagos)}</span> },
                    { key: 'saldo', label: 'Saldo', align: 'right', render: (v) => <span className="tabular-nums font-semibold">{fmtMoney(v.saldo)}</span> },
                    {
                      key: 'brands',
                      label: 'Marcas',
                      render: (v) => <div className="flex flex-wrap gap-1">{v.brands.map((b) => <Badge key={b} tone="slate">{b}</Badge>)}</div>,
                    },
                  ]}
                />
              </Card>

              {openFact?.startsWith('c:') && (
                <FacturasPanel
                  facturas={clienteDetail.vendors.find((v) => v.vendor === Number(openFact.slice(2)))?.facturas || []}
                  title={`Facturas de VEND ${openFact.slice(2)} → ${clienteDetail.cliente || clienteDetail.nro}`}
                />
              )}
            </>
          )}
        </>
      )}

      {mode === 'vendedor' && (
        <>
          <Card title="Seleccionar vendedor" subtitle="Ver a qué clientes vendió, cuánto, y las facturas asociadas">
            <div className="flex flex-wrap gap-1.5">
              {codigos.map((c) => {
                const v = vendors.find((x) => x.vendor === c)
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      setVendSel(c)
                      setOpenFact(null)
                    }}
                    className={cls('chip transition', vendSel === c ? 'bg-primary-100 text-primary-700 dark:bg-primary-900/40 dark:text-primary-300' : 'bg-border-light text-mut-light dark:bg-border-dark dark:text-mut-dark hover:bg-primary-100')}
                  >
                    VEND {c} · {fmtMoney(v?.saldo || 0)}
                  </button>
                )
              })}
            </div>
          </Card>

          {vendSel != null && (
            <>
              <Card
                title={`Vendedor VEND ${vendSel}`}
                subtitle={`${vendNombre(vendSel)} · ${fmtInt(vendClients.length)} clientes · Deuda en calle ${fmtMoney(vendClients.reduce((a, c) => a + c.saldo, 0))}`}
                right={<button type="button" className="btn-ghost" onClick={() => setVendSel(null)}>✕</button>}
              >
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <KpiCard label="Clientes" value={fmtInt(vendClients.length)} icon="🏢" tone="primary" />
                  <KpiCard label="Facturas" value={fmtInt(vendClients.reduce((a, c) => a + c.cbts, 0))} icon="📄" tone="warning" />
                  <KpiCard label="Vendido" value={fmtMoney(vendClients.reduce((a, c) => a + c.importe, 0))} icon="🧾" tone="primary" />
                  <KpiCard label="Deuda en calle" value={fmtMoney(vendClients.reduce((a, c) => a + c.saldo, 0))} icon="💳" tone="danger" />
                </div>
              </Card>

              <Card title={`Clientes a los que les vendió VEND ${vendSel}`} subtitle="Hacé clic en un cliente para ver sus facturas con este vendedor">
                <DataTable
                  data={vendClients}
                  pageSize={12}
                  rowKey={(c) => `c${c.nro}`}
                  onRowClick={(c) => setOpenFact(openFact === `v:${c.nro}` ? null : `v:${c.nro}`)}
                  columns={[
                    { key: 'cliente', label: 'Cliente', render: (c) => <span className="font-medium">{c.cliente}</span> },
                    { key: 'nro', label: 'Nro', width: '80px' },
                    { key: 'localidad', label: 'Localidad', render: (c) => <span className="text-xs">{c.localidad || '—'}</span> },
                    { key: 'cbts', label: 'Facturas', align: 'right', render: (c) => <span className="tabular-nums">{fmtInt(c.cbts)}</span> },
                    { key: 'importe', label: 'Vendido', align: 'right', render: (c) => <span className="tabular-nums">{fmtMoney(c.importe)}</span> },
                    { key: 'pagos', label: 'Cobrado', align: 'right', render: (c) => <span className="tabular-nums text-success-500">{fmtMoney(c.pagos)}</span> },
                    { key: 'saldo', label: 'Deuda', align: 'right', render: (c) => <span className="tabular-nums font-semibold">{fmtMoney(c.saldo)}</span> },
                    { key: 'moraMax', label: 'Mora máx', align: 'right', render: (c) => <Badge tone={c.moraMax > 90 ? 'red' : c.moraMax > 60 ? 'amber' : 'slate'}>{fmtInt(Math.round(c.moraMax))} d</Badge> },
                  ]}
                />
              </Card>

              {openFact?.startsWith('v:') && (
                <FacturasPanel
                  facturas={vendClients.find((c) => c.nro === openFact.slice(2))?.facturas || []}
                  title={`Facturas de ${vendClients.find((c) => c.nro === openFact.slice(2))?.cliente || openFact.slice(2)} → VEND ${vendSel}`}
                />
              )}
            </>
          )}
        </>
      )}

      {mode === 'matriz' && (
        <>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
            <KpiCard label="Clientes" value={fmtInt(clientList.length)} icon="🏢" tone="primary" />
            <KpiCard label="Vendedores" value={fmtInt(codigos.length)} icon="👤" tone="primary" />
            <KpiCard label="Relaciones Cliente↔Vendedor" value={fmtInt(matriz.reduce((a, c) => a + c.vendors.length, 0))} icon="🔗" tone="warning" />
            <KpiCard label="Clientes multirrelación" value={fmtInt(multi.length)} icon="🔁" tone="danger" sub="compran a más de un vendedor" />
            <KpiCard label="Promedio vendedores/cliente" value={avgVend} icon="⚖️" tone="success" />
          </div>

          <Card title="Clientes que compran a varios vendedores" subtitle="Cuentas compartidas · ver desglose por vendedor">
            <DataTable
              data={multi.sort((a, b) => b.vendors.length - a.vendors.length || b.saldo - a.saldo)}
              pageSize={12}
              rowKey={(c) => `m${c.nro}`}
              columns={[
                { key: 'cliente', label: 'Cliente', render: (c) => <span className="font-medium">{c.cliente}</span> },
                { key: 'nro', label: 'Nro', width: '80px' },
                { key: 'localidad', label: 'Localidad', render: (c) => <span className="text-xs">{c.localidad || '—'}</span> },
                {
                  key: 'vendors',
                  label: 'Desglose por vendedor',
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
        </>
      )}
    </div>
  )
}
