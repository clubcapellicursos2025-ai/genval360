import { useMemo, useState } from 'react'
import { useData } from '../lib/data.jsx'
import { KpiCard } from '../components/ui/KpiCard.jsx'
import { Card } from '../components/ui/Card.jsx'
import { Badge, PriorityBadge } from '../components/ui/Badge.jsx'
import { DataTable } from '../components/ui/DataTable.jsx'
import { StatBar } from '../components/ui/StatBar.jsx'
import { cls, fmtMoney, fmtPct, fmtInt, fmtDate } from '../lib/format.js'
import { useLocalActions } from '../hooks/useCrm.js'

const ACCION_TYPES = [
  { value: 'llamada', label: '📞 Llamada' },
  { value: 'visita', label: '🏠 Visita' },
  { value: 'promesa_pago', label: '🤝 Promesa de pago' },
  { value: 'pago_parcial', label: '💵 Pago parcial' },
]

export function GestionCobranzas() {
  const { rows, derived, planByVendor, tareasByVendor } = useData()
  const { actions, addAction } = useLocalActions()
  const [vendorSel, setVendorSel] = useState('all')
  const [taskFor, setTaskFor] = useState(null)
  const [form, setForm] = useState({ tipo: 'llamada', observacion: '', fecha_compromiso: '', monto_comprometido: '' })

  const vendorList = useMemo(() => {
    const vs = derived?.vendorStats || []
    const map = new Map(vs.map((v) => [v.vendor, v]))
    const arr = []
    for (let i = 1; i <= 26; i += 1) {
      arr.push(map.get(i) || { vendor: i, comprobantes: 0, asignado: 0, recuperos: 0, saldo: 0, efectividad: 0 })
    }
    return arr.filter((v) => v.comprobantes > 0)
  }, [derived])

  const stats = useMemo(() => {
    const list = vendorSel === 'all' ? vendorList : vendorList.filter((v) => v.vendor === Number(vendorSel))
    const asignado = list.reduce((a, v) => a + v.asignado, 0)
    const recuperos = list.reduce((a, v) => a + v.recuperos, 0)
    const saldo = list.reduce((a, v) => a + v.saldo, 0)
    return { asignado, recuperos, saldo, efectividad: asignado > 0 ? (recuperos / asignado) * 100 : 0 }
  }, [vendorList, vendorSel])

  const planes = useMemo(
    () => (vendorSel === 'all' ? derived?.planes || [] : planByVendor(Number(vendorSel))),
    [vendorSel, derived, planByVendor]
  )

  const tareas = useMemo(
    () => (vendorSel === 'all' ? derived?.tareas || [] : tareasByVendor(Number(vendorSel))),
    [vendorSel, derived, tareasByVendor]
  )

  const tareasCriticas = tareas.filter((t) => t.priority === 'crítica').length
  const vendorName = vendorSel === 'all' ? 'toda la cartera' : `VEND ${vendorSel}`

  const submitAction = (e) => {
    e.preventDefault()
    if (!taskFor) return
    addAction({
      cliente_id: taskFor.nro,
      cliente: taskFor.cliente,
      vendedor_id: taskFor.vendor,
      tipo: form.tipo,
      observacion: form.observacion,
      fecha_compromiso: form.fecha_compromiso || null,
      monto_comprometido: form.monto_comprometido ? Number(form.monto_comprometido) : null,
      estado: 'pendiente',
    })
    setTaskFor(null)
    setForm({ tipo: 'llamada', observacion: '', fecha_compromiso: '', monto_comprometido: '' })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            className={cls('chip px-3 py-1.5', vendorSel === 'all' ? 'bg-primary-500 text-white' : 'bg-card-2-light dark:bg-card-2-dark')}
            onClick={() => setVendorSel('all')}
          >
            Todos
          </button>
          {vendorList.slice(0, 13).map((v) => (
            <button
              key={v.vendor}
              type="button"
              className={cls('chip px-3 py-1.5', vendorSel === String(v.vendor) ? 'bg-primary-500 text-white' : 'bg-card-2-light dark:bg-card-2-dark')}
              onClick={() => setVendorSel(String(v.vendor))}
            >
              VEND {v.vendor}
            </button>
          ))}
        </div>
        <Badge tone="indigo">Cartera activa: {vendorName}</Badge>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Deuda Asignada" value={fmtMoney(stats.asignado)} icon="📋" tone="primary" sub={vendorName} />
        <KpiCard label="Recuperos Registrados" value={fmtMoney(stats.recuperos)} icon="💵" tone="success" sub="Pagos y créditos a cuenta" />
        <KpiCard label="Saldo Vencido Neto" value={fmtMoney(stats.saldo)} icon="🧾" tone="warning" sub="Deuda asignada pendiente" />
        <KpiCard
          label="Efectividad de Cobranza"
          value={fmtPct(stats.efectividad)}
          icon="🏆"
          tone={stats.efectividad > 60 ? 'success' : stats.efectividad > 30 ? 'warning' : 'danger'}
          sub="Recuperos ÷ deuda asignada"
        />
      </div>

      <Card
        title="Ranking de Efectividad de Cobranza por Vendedor"
        subtitle="Deuda asignada vs. recuperos registrados"
      >
        <div className="space-y-2.5">
          {vendorList.slice(0, 12).map((v) => (
            <StatBar
              key={v.vendor}
              label={`VEND ${v.vendor} · ${fmtMoney(v.asignado)}`}
              value={fmtPct(v.efectividad)}
              pct={v.efectividad}
               color={v.efectividad > 60 ? '#2E9E6F' : v.efectividad > 30 ? '#D97A06' : '#CF3A54'}
            />
          ))}
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card
          title="Smart Task List · Priorización de Cobro"
          subtitle={`${tareas.length} clientes a gestionar · ${tareasCriticas} en riesgo crítico`}
          bodyClassName="p-0"
        >
          <DataTable
            data={tareas.slice(0, 60)}
            pageSize={8}
            rowKey={(r) => r.nro}
            onRowClick={(r) => setTaskFor(r)}
            columns={[
              { key: 'cliente', label: 'Cliente', sortable: true },
              {
                key: 'priority',
                label: 'Prioridad',
                sortable: true,
                render: (r) => <PriorityBadge priority={r.priority} />,
              },
              {
                key: 'mora',
                label: 'Mora',
                sortable: true,
                align: 'right',
                render: (r) => <span className="tabular-nums">{fmtInt(r.mora)} d</span>,
              },
              {
                key: 'diasSinPago',
                label: 'Sin pago',
                sortable: true,
                align: 'right',
                render: (r) => <span className="tabular-nums">{fmtInt(r.diasSinPago)} d</span>,
              },
              {
                key: 'saldo',
                label: 'Exposición',
                sortable: true,
                align: 'right',
                render: (r) => (
                  <span className="font-semibold tabular-nums text-danger-500 dark:text-danger-400">
                    {fmtMoney(r.saldo)}
                  </span>
                ),
              },
            ]}
          />
          <div className="border-t border-border-light/70 dark:border-border-dark/70 px-3 py-2 text-[11px] text-mut-light dark:text-mut-dark">
            💡 Haz clic en un cliente para registrar una gestión de cobro.
          </div>
        </Card>

        <Card
          title="Plan de Acción de Cobro Automatizado"
          subtitle="Ordenado por mora máxima y saldo vencido"
          bodyClassName="p-0"
        >
          <DataTable
            data={planes.slice(0, 120)}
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
                render: (r) => <span className="tabular-nums">{fmtInt(Math.round(r.moraMax))} d</span>,
              },
              {
                key: 'saldo',
                label: 'Saldo',
                sortable: true,
                align: 'right',
                render: (r) => <span className="font-semibold tabular-nums">{fmtMoney(r.saldo)}</span>,
              },
              {
                key: 'accion',
                label: 'Acción sugerida',
                render: (r) =>
                  r.moraMax > 120 ? (
                    <Badge tone="red">Gestión judicial / corte</Badge>
                  ) : r.moraMax > 60 ? (
                    <Badge tone="amber">Visita presencial</Badge>
                  ) : r.moraMax > 30 ? (
                    <Badge tone="indigo">Llamada de cobro</Badge>
                  ) : (
                    <Badge tone="green">Recordatorio</Badge>
                  ),
              },
            ]}
          />
        </Card>
      </div>

      {actions.length > 0 && (
        <Card title="Historial de Gestiones Registradas">
          <DataTable
            data={actions}
            pageSize={6}
            rowKey={(r) => r.id}
            columns={[
              { key: 'cliente', label: 'Cliente', sortable: true },
              {
                key: 'tipo',
                label: 'Gestión',
                sortable: true,
                render: (r) => ACCION_TYPES.find((t) => t.value === r.tipo)?.label || r.tipo,
              },
              { key: 'observacion', label: 'Observación' },
              {
                key: 'fecha_compromiso',
                label: 'Compromiso',
                render: (r) => (r.fecha_compromiso ? fmtDate(r.fecha_compromiso) : '—'),
              },
              {
                key: 'monto_comprometido',
                label: 'Monto',
                align: 'right',
                render: (r) => (r.monto_comprometido ? fmtMoney(r.monto_comprometido) : '—'),
              },
              { key: 'estado', label: 'Estado', render: (r) => <Badge tone="amber">{r.estado}</Badge> },
            ]}
          />
        </Card>
      )}

      {taskFor && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onClick={() => setTaskFor(null)}>
          <div className="card w-full max-w-lg p-5" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-base font-bold">Registrar gestión · {taskFor.cliente}</h3>
            <p className="mt-0.5 text-xs text-mut-light dark:text-mut-dark">
              Saldo {fmtMoney(taskFor.saldo)} · Mora {fmtInt(taskFor.mora)} días · {taskFor.localidad}
            </p>
            <form className="mt-4 space-y-3" onSubmit={submitAction}>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-mut-light dark:text-mut-dark">Tipo de gestión</span>
                <select className="input" value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })}>
                  {ACCION_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-mut-light dark:text-mut-dark">Observación</span>
                <textarea
                  className="input min-h-20"
                  value={form.observacion}
                  onChange={(e) => setForm({ ...form, observacion: e.target.value })}
                  placeholder="Ej.: cliente se comprometió a transferir el 50% antes del viernes"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-mut-light dark:text-mut-dark">Próximo contacto</span>
                  <input type="date" className="input" value={form.fecha_compromiso} onChange={(e) => setForm({ ...form, fecha_compromiso: e.target.value })} />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-mut-light dark:text-mut-dark">Monto comprometido</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="input"
                    placeholder="0,00"
                    value={form.monto_comprometido}
                    onChange={(e) => setForm({ ...form, monto_comprometido: e.target.value })}
                  />
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" className="btn-ghost" onClick={() => setTaskFor(null)}>
                  Cancelar
                </button>
                <button type="submit" className="btn-primary">
                  Guardar gestión
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
