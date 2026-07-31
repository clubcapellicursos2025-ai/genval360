import { ComposedChart, Line, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts'
import { fmtCompact, fmtMoney, fmtDateShort } from '../../lib/format.js'
import { CHART_COLORS } from '../../lib/genval/schema.js'

function TrendTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border border-border-light dark:border-border-dark bg-card-light dark:bg-card-dark px-3 py-2 text-xs shadow-card">
      <p className="font-semibold">{label}</p>
      <div className="mt-1 space-y-0.5">
        {payload.map((p) => (
          <div key={p.dataKey} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-1.5 text-mut-light dark:text-mut-dark">
              <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: p.color }} />
              {p.name}
            </span>
            <span className="tabular-nums font-medium">{fmtMoney(p.value)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * Tendencias: barras = emisiones/recuperos mensuales, línea = saldo neto.
 * @param {Array<{label:string, emisiones:number, recuperos:number, saldo:number}>} data
 */
export function TrendLine({ data, height = 260 }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
        <CartesianGrid strokeDasharray="3 3" className="stroke-border-light dark:stroke-border-dark" vertical={false} />
        <XAxis
          dataKey="label"
          tick={{ fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          className="fill-mut-light dark:fill-mut-dark"
        />
        <YAxis
          tickFormatter={fmtCompact}
          tick={{ fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          width={58}
          className="fill-mut-light dark:fill-mut-dark"
        />
        <Tooltip content={<TrendTooltip />} cursor={{ fill: 'rgba(148,163,184,0.08)' }} />
        <Legend wrapperStyle={{ fontSize: 11 }} />
        <Bar dataKey="emisiones" name="Emisiones" fill={CHART_COLORS.emisiones} radius={[3, 3, 0, 0]} />
        <Bar dataKey="recuperos" name="Recuperos" fill={CHART_COLORS.recuperos} radius={[3, 3, 0, 0]} />
        <Line dataKey="saldo" name="Saldo neto" stroke={CHART_COLORS.saldoNeto} strokeWidth={2.2} dot={{ r: 2 }} type="monotone" />
      </ComposedChart>
    </ResponsiveContainer>
  )
}

export function fmtDateTick(v) {
  return fmtDateShort(v)
}
