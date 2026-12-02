import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useData } from '../lib/data.jsx'
import { useCatalog } from '../lib/catalog.jsx'
import { useDebounce } from '../hooks/useCrm.js'
import { Card } from '../components/ui/Card.jsx'
import { Badge } from '../components/ui/Badge.jsx'
import { DataTable } from '../components/ui/DataTable.jsx'
import { KpiCard } from '../components/ui/KpiCard.jsx'
import { EmptyState } from '../components/ui/StatBar.jsx'
import { buildAnalisisDeudaMoraPdf } from '../lib/pdf.js'
import { buildClientes, evaluarCliente, resultadoInfo } from '../lib/genval/aprobacion.js'
import { fmtMoney, fmtDate, fmtInt, fmtPct, cls } from '../lib/format.js'
import { todayISO } from '../lib/genval/parser.js'

const TONO_KPI = { green: 'success', red: 'danger', indigo: 'primary' }

const norm = (s) =>
  String(s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

function exportCsv(ev, refDate) {
  const head = [
    'CLIENTE',
    'NRO_CUENTA',
    'CUIT',
    'SEGMENTO',
    'CANT_CHEQUES',
    'CHEQUES',
    'DEUDA_ACUMULADA',
    'PCT_EXIGIBLE',
    'MINIMO_EXIGIBLE',
    'CANCELADO_COMPUTABLE',
    'DIFERENCIA_PENDIENTE',
    'ESTADO',
    'RESULTADO_GENERAL',
    'FECHA_EVALUACION',
  ]
  const lines = [
    head.join(';'),
    ...ev.segmentos.map((s) =>
      [
        ev.cliente,
        ev.nro,
        ev.cuit,
        s.label,
        s.cantidad,
        s.cheques.map((c) => c.cbt).join(' / '),
        s.deuda,
        fmtPct(s.minPct, 0),
        s.minimo,
        s.cancelado,
        s.diferencia,
        s.cumple ? 'Cumple' : 'No cumple',
        resultadoInfo(ev.resultado).etiqueta,
        refDate,
      ]
        .map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`)
        .join(';')
    ),
  ]
  const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `Analisis_Deuda_${ev.nro}_${refDate}.csv`
  a.click()
  URL.revokeObjectURL(a.href)
}

export function AprobacionPedidos() {
  const { rows, refDate } = useData()
  const catalog = useCatalog()
  const [searchParams, setSearchParams] = useSearchParams()
  const nroParam = searchParams.get('nro')

  const [query, setQuery] = useState('')
  const [selectedNro, setSelectedNro] = useState(() => nroParam || null)
  const [segmentoActivo, setSegmentoActivo] = useState('todos')
  const debounced = useDebounce(query, 250)

  useEffect(() => {
    if (nroParam) setSelectedNro(nroParam)
  }, [nroParam])

  const clientes = useMemo(() => {
    const map = new Map(buildClientes(rows).map((c) => [c.nro, c]))
    for (const c of catalog.clientes || []) {
      const actual = map.get(c.nro)
      if (!actual) {
        map.set(c.nro, {
          nro: c.nro,
          nombre: c.nombre || '',
          cuit: c.cuit || '',
          localidad: c.localidad || '',
          domicilio: c.domicilio || '',
          vendor: c.vendedor ?? null,
        })
      } else {
        map.set(c.nro, {
          ...actual,
          cuit: actual.cuit || c.cuit || '',
          localidad: actual.localidad || c.localidad || '',
          domicilio: actual.domicilio || c.domicilio || '',
        })
      }
    }
    return [...map.values()].sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), 'es'))
  }, [rows, catalog.clientes])

  const resultados = useMemo(() => {
    const q = norm(debounced).trim()
    if (!q) return []
    return clientes
      .filter((c) => norm(c.nro).includes(q) || norm(c.nombre).includes(q) || norm(c.cuit).includes(q))
      .slice(0, 50)
  }, [clientes, debounced])

  const evaluacion = useMemo(
    () => evaluarCliente(rows, refDate, selectedNro),
    [rows, refDate, selectedNro]
  )

  const setNro = (nro, limpiarBusqueda = false) => {
    setSelectedNro(nro)
    setSegmentoActivo('todos')
    setSearchParams(nro ? { nro: String(nro) } : {}, { replace: true })
    if (limpiarBusqueda) setQuery('')
  }

  const resultado = evaluacion ? resultadoInfo(evaluacion.resultado) : null
  const chequesVisibles = evaluacion
    ? segmentoActivo === 'todos'
      ? evaluacion.cheques
      : evaluacion.cheques.filter((c) => c.segmento === segmentoActivo)
    : []

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-primary-200 bg-primary-50 px-4 py-3 text-sm text-primary-800 dark:border-primary-800/50 dark:bg-primary-900/20 dark:text-primary-200">
        <b>ℹ️ Módulo informativo.</b> No habilita ni impide compras: consolida los saldos pendientes de cheques por
        antigüedad de mora y ordena la decisión comercial de Facturación con los datos ya cargados en GENVAL 360°.
      </div>

      <Card
        title="Buscar cliente"
        subtitle="Ingresá número de cuenta, nombre o CUIT/DNI para localizar al cliente y evaluar su deuda en cheques"
      >
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mut-light dark:text-mut-dark">
              🔍
            </span>
            <input
              className="input pl-9"
              placeholder="Buscar por Nro. de cuenta, nombre o CUIT/DNI"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus={!evaluacion}
            />
          </div>
          {evaluacion && (
            <button type="button" className="btn-ghost" onClick={() => setNro(null, true)}>
              ✕ Cambiar cliente
            </button>
          )}
        </div>

        {!evaluacion && (
          <div className="mt-4">
            {debounced ? (
              <DataTable
                data={resultados}
                pageSize={8}
                rowKey={(c) => c.nro}
                onRowClick={(c) => setNro(c.nro, true)}
                emptyText="No se encontró ningún cliente con ese dato"
                columns={[
                  { key: 'nombre', label: 'Nombre / Razón social', sortable: true },
                  { key: 'nro', label: 'Nro. cuenta', render: (c) => <span className="font-mono text-xs">{c.nro}</span> },
                  { key: 'cuit', label: 'CUIT / DNI', render: (c) => <span className="font-mono text-xs">{c.cuit || '—'}</span> },
                  { key: 'localidad', label: 'Localidad', render: (c) => <span className="text-xs">{c.localidad || '—'}</span> },
                ]}
              />
            ) : (
              <EmptyState
                icon="🔎"
                title="Buscá un cliente para comenzar"
                hint="La evaluación se muestra recién después de seleccionar un cliente. No se presenta un listado general."
              />
            )}
          </div>
        )}
      </Card>

      {evaluacion && resultado && (
        <>
          <div className="card p-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="grid h-12 w-12 place-items-center rounded-xl bg-primary-500/10 text-lg font-bold text-primary-600 dark:text-primary-300">
                {evaluacion.cliente.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-lg font-bold">{evaluacion.cliente}</h2>
                <p className="text-xs text-mut-light dark:text-mut-dark">
                  Nro. <span className="font-mono">{evaluacion.nro}</span>
                  {evaluacion.cuit && <> · CUIT/DNI <span className="font-mono">{evaluacion.cuit}</span></>}
                  {evaluacion.localidad && <> · {evaluacion.localidad}</>}
                  {evaluacion.vendor != null && <> · VEND {evaluacion.vendor}</>}
                </p>
              </div>
              <Badge tone={resultado.tono}>{resultado.etiqueta}</Badge>
              <div className="flex gap-2">
                <button type="button" className="btn-ghost" onClick={() => exportCsv(evaluacion, refDate)}>
                  ⬇ CSV
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() =>
                    buildAnalisisDeudaMoraPdf({
                      evaluacion,
                      refDate,
                      fechaReporte: todayISO(),
                    })
                  }
                >
                  🖨️ Exportar PDF
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
            <KpiCard label="Deuda total pendiente" value={fmtMoney(evaluacion.resumen.deudaTotal)} icon="💼" tone="primary" />
            <KpiCard label="Deuda vencida" value={fmtMoney(evaluacion.resumen.deudaVencida)} icon="⏳" tone="danger" />
            <KpiCard
              label="Cheques no vencidos"
              value={fmtInt(evaluacion.resumen.cantNoVencidos)}
              icon="📅"
              tone="neutral"
              sub={fmtMoney(evaluacion.resumen.deudaNoVencida)}
            />
            <KpiCard label="Total de cheques" value={fmtInt(evaluacion.resumen.totalCheques)} icon="🧾" tone="neutral" />
            <KpiCard
              label="Resultado general"
              value={resultado.etiqueta}
              icon={resultado.key === 'cumple' ? '✅' : resultado.key === 'no_cumple' ? '⚠️' : '—'}
              tone={TONO_KPI[resultado.tono] || 'neutral'}
              sub={`${evaluacion.resumen.segmentosIncumplidos} segmentos con incumplimiento`}
            />
          </div>

          {evaluacion.motivos.length > 0 && (
            <div className="rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-800 dark:border-danger-700/50 dark:bg-danger-900/20 dark:text-danger-200">
              <b>⚠️ Incumplimientos detectados.</b>
              <ul className="mt-1.5 list-disc pl-5">
                {evaluacion.motivos.map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ul>
            </div>
          )}

          <Card
            title="Clasificación por antigüedad de mora"
            subtitle="El porcentaje exigible se aplica sobre el total de saldos pendientes de cada segmento"
          >
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
              {evaluacion.segmentos.map((s) => (
                <button
                  type="button"
                  key={s.key}
                  onClick={() => setSegmentoActivo(s.key)}
                  className={cls(
                    'rounded-xl border p-3 text-left transition',
                    segmentoActivo === s.key
                      ? 'border-primary-500 bg-primary-500/10 ring-1 ring-primary-500/30'
                      : 'border-border-light hover:bg-card-2-light dark:border-border-dark dark:hover:bg-card-2-dark'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-mut-light dark:text-mut-dark">
                      {s.label}
                    </span>
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                  </div>
                  <p className="mt-1.5 text-xl font-bold tabular-nums">{fmtMoney(s.deuda)}</p>
                  <p className="text-[11px] text-mut-light dark:text-mut-dark">
                    {fmtInt(s.cantidad)} cheques · exigible {fmtPct(s.minPct, 0)}
                  </p>
                  <div className="mt-2 space-y-1 border-t border-border-light/70 pt-2 text-[11px] dark:border-border-dark/70">
                    <div className="flex justify-between">
                      <span className="text-mut-light dark:text-mut-dark">Mínimo exigido</span>
                      <span className="font-semibold tabular-nums">{fmtMoney(s.minimo)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-mut-light dark:text-mut-dark">Cancelado computable</span>
                      <span className="font-semibold tabular-nums text-success-500">{fmtMoney(s.cancelado)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-mut-light dark:text-mut-dark">Diferencia pendiente</span>
                      <span className={cls('font-semibold tabular-nums', s.diferencia > 0 ? 'text-danger-500' : '')}>
                        {fmtMoney(s.diferencia)}
                      </span>
                    </div>
                  </div>
                  <div className="mt-2">
                    {s.esVencido ? (
                      <Badge tone={s.cumple ? 'green' : 'red'}>{s.cumple ? 'Cumple' : 'No cumple'}</Badge>
                    ) : (
                      <Badge tone="slate">Separado del cálculo</Badge>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </Card>

          <Card
            title={`Detalle de cheques (${chequesVisibles.length})`}
            subtitle="Trazabilidad de cada cheque con su orden de compra, vencimiento y saldo pendiente"
            right={
              <select
                className="input py-1.5"
                value={segmentoActivo}
                onChange={(e) => setSegmentoActivo(e.target.value)}
              >
                <option value="todos">Todos los segmentos</option>
                {evaluacion.segmentos.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
            }
            bodyClassName="p-0"
          >
            <DataTable
              data={chequesVisibles}
              pageSize={12}
              rowKey={(c) => c.key}
              emptyText="No hay cheques en este segmento"
              columns={[
                { key: 'cbt', label: 'Nº cheque', render: (c) => <span className="font-mono text-xs">{c.cbt || '—'}</span> },
                { key: 'orden', label: 'Orden compra', render: (c) => <span className="font-mono text-xs">{c.orden}</span> },
                { key: 'fecha', label: 'Emisión', render: (c) => fmtDate(c.fecha) },
                { key: 'vecmto', label: 'Vencimiento', render: (c) => fmtDate(c.vecmto) },
                {
                  key: 'diasMora',
                  label: 'Días mora',
                  align: 'right',
                  render: (c) => <span className={cls('tabular-nums', c.diasMora > 60 && 'font-semibold text-danger-500')}>{fmtInt(c.diasMora)} d</span>,
                },
                { key: 'importe', label: 'Importe', align: 'right', render: (c) => <span className="tabular-nums">{fmtMoney(c.importe)}</span> },
                { key: 'pagos', label: 'Cancelado', align: 'right', render: (c) => <span className="tabular-nums text-success-500">{fmtMoney(c.pagos)}</span> },
                {
                  key: 'saldo',
                  label: 'Saldo pendiente',
                  align: 'right',
                  render: (c) => <span className="tabular-nums font-semibold text-danger-500">{fmtMoney(c.saldo)}</span>,
                },
                { key: 'segmentoLabel', label: 'Segmento', render: (c) => <Badge tone="slate">{c.segmentoLabel}</Badge> },
                { key: 'estado', label: 'Estado', render: (c) => <Badge tone={c.noVencido ? 'indigo' : 'amber'}>{c.estado}</Badge> },
              ]}
            />
          </Card>
        </>
      )}
    </div>
  )
}
