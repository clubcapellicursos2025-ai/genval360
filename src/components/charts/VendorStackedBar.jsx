import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts'
import { AGING_BUCKETS } from '../../lib/genval/schema.js'
import { fmtCompact, fmtMoney } from '../../lib/format.js'

function StackedTooltip({ active, payload, label }) {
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
 * Barras apiladas de exposición por vendedor (por bucket de aging).
 * @param {Array<{name:string, [bucketKey]:number}>} data
 */
export function VendorStackedBar({ data, height = 280 }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
        <CartesianGrid strokeDasharray="3 3" className="stroke-border-light dark:stroke-border-dark" vertical={false} />
        <XAxis
          dataKey="name"
          tick={{ fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          className="fill-mut-light dark:fill-mut-dark"
          interval={0}
        />
        <YAxis
          tickFormatter={fmtCompact}
          tick={{ fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          width={58}
          className="fill-mut-light dark:fill-mut-dark"
        />
        <Tooltip content={<StackedTooltip />} cursor={{ fill: 'rgba(148,163,184,0.08)' }} />
        <Legend wrapperStyle={{ fontSize: 11 }} />
        {AGING_BUCKETS.map((b) => (
          <Bar key={b.key} dataKey={b.key} name={b.label} stackId="exp" fill={b.color} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  )
}
