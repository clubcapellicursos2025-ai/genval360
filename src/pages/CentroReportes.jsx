import { useMemo, useState } from 'react'
import { useData } from '../lib/data.jsx'
import { Card } from '../components/ui/Card.jsx'
import { Badge } from '../components/ui/Badge.jsx'
import { DataTable } from '../components/ui/DataTable.jsx'
import { buildHojaDeRutaPdf, buildResumenPdf } from '../lib/pdf.js'
import { fmtMoney, fmtDate, fmtInt, fmtPct } from '../lib/format.js'
import { todayISO } from '../lib/genval/parser.js'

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
  const [vendorSel, setVendorSel] = useState('all')
  const [soloVencido, setSoloVencido] = useState(false)
  const [preview, setPreview] = useState(false)

  const vendors = useMemo(() => {
    const vs = derived?.vendorStats || []
    return vs.map((v) => ({ vendor: v.vendor, saldo: v.saldo })).sort((a, b) => a.vendor - b.vendor)
  }, [derived])

  const scoped = useMemo(() => {
    const source = vendorSel === 'all' ? rows : rows.filter((r) => r.vendor === Number(vendorSel))
    return soloVencido ? source.filter((r) => r.saldo > 0 && r.vecmto && r.vecmto < refDate) : source
  }, [rows, vendorSel, soloVencido, refDate])

  const totals = useMemo(() => {
    const bruto = scoped.reduce((a, r) => a + Math.max(0, r.saldo), 0)
    const neto = scoped.reduce((a, r) => a + r.saldo, 0)
    const cuentas = new Set(scoped.map((r) => r.nro)).size
    return { bruto, neto, cuentas, comprobantes: scoped.length }
  }, [scoped])

  const handleHojaRuta = () => {
    buildHojaDeRutaPdf({ rows: scoped, refDate, vendor: vendorSel === 'all' ? null : Number(vendorSel), fechaReporte: todayISO(), soloVencido })
  }

  const handleResumen = () => {
    buildResumenPdf({ rows: scoped, refDate })
  }

  const handleCsv = () => exportCsv(scoped, refDate)

  const vendorLabel = vendorSel === 'all' ? 'Cartera Global' : `VEND ${vendorSel}`

  return (
    <div className="space-y-4">
      <Card title="Centro de Reportes" subtitle="Hojas de ruta imprimibles y exportación de informes de cobro">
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
            <button type="button" className="btn-ghost" onClick={() => setPreview((p) => !p)}>
              👁 {preview ? 'Ocultar vista previa' : 'Vista previa'}
            </button>
            <button type="button" className="btn-ghost" onClick={handleCsv}>
              ⬇ CSV
            </button>
            <button type="button" className="btn-ghost" onClick={handleResumen}>
              📄 Resumen PDF
            </button>
            <button type="button" className="btn-primary" onClick={handleHojaRuta}>
              🖨️ Hoja de Ruta PDF
            </button>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <div className="card p-4">
          <p className="text-[11px] font-semibold uppercase text-mut-light dark:text-mut-dark">Informe</p>
          <p className="mt-1 text-xl font-bold">{vendorLabel}</p>
          <p className="text-xs text-mut-light dark:text-mut-dark">{soloVencido ? 'Solo vencido' : 'Cartera completa'}</p>
        </div>
        <div className="card p-4">
          <p className="text-[11px] font-semibold uppercase text-mut-light dark:text-mut-dark">Clientes</p>
          <p className="mt-1 text-xl font-bold tabular-nums">{fmtInt(totals.cuentas)}</p>
        </div>
        <div className="card p-4">
          <p className="text-[11px] font-semibold uppercase text-mut-light dark:text-mut-dark">Comprobantes</p>
          <p className="mt-1 text-xl font-bold tabular-nums">{fmtInt(totals.comprobantes)}</p>
        </div>
        <div className="card p-4">
          <p className="text-[11px] font-semibold uppercase text-mut-light dark:text-mut-dark">Saldo neto</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-danger-500">{fmtMoney(totals.neto)}</p>
          <p className="text-xs text-mut-light dark:text-mut-dark">Bruto {fmtMoney(totals.bruto)}</p>
        </div>
      </div>

      <Card
        title="Hoja de Ruta de Cobranza Semanal · Vista Previa"
        subtitle={`${vendorLabel} · ${fmtDate(todayISO())} · ${fmtPct(scoped.length ? totals.neto / Math.max(1, totals.bruto) * 100 : 0, 0)} neto/bruto`}
        right={<Badge tone="indigo">{fmtInt(scoped.length)} registros</Badge>}
        bodyClassName="p-0"
      >
        {preview ? (
          <DataTable
            data={scoped.slice(0, 200)}
            pageSize={14}
            rowKey={(r) => `${r.cbt}-${r.fecha}`}
            columns={[
              { key: 'cliente', label: 'Cliente', sortable: true },
              { key: 'localidad', label: 'Localidad', sortable: true },
              {
                key: 'brand',
                label: 'Marca',
                sortable: true,
                render: (r) => <Badge tone="slate">{r.brand}</Badge>,
              },
              {
                key: 'cbt',
                label: 'CPBT',
                render: (r) => <span className="font-mono text-xs">{r.cbt}</span>,
              },
              { key: 'vecmto', label: 'Venc.', render: (r) => fmtDate(r.vecmto) },
              {
                key: 'mora',
                label: 'Mora',
                sortable: true,
                align: 'right',
                render: (r) => <span className="tabular-nums">{fmtInt(r.mora)} d</span>,
              },
              {
                key: 'importe',
                label: 'Importe',
                sortable: true,
                align: 'right',
                render: (r) => <span className="tabular-nums">{fmtMoney(r.importe)}</span>,
              },
              {
                key: 'saldo',
                label: 'Saldo',
                sortable: true,
                align: 'right',
                render: (r) => (
                  <span className="tabular-nums font-semibold text-danger-500">{fmtMoney(r.saldo)}</span>
                ),
              },
            ]}
          />
        ) : (
          <div className="grid place-items-center py-16 text-center">
            <div className="text-4xl">🖨️</div>
            <p className="mt-2 text-sm text-mut-light dark:text-mut-dark">
              Haz clic en «Vista previa» para revisar el informe antes de exportarlo.
            </p>
          </div>
        )}
      </Card>
    </div>
  )
}
