import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts'
import { AGING_BUCKETS } from '../../lib/genval/schema.js'
import { fmtMoney } from '../../lib/format.js'

function DonutTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const p = payload[0]
  return (
    <div className="rounded-lg border border-border-light dark:border-border-dark bg-card-light dark:bg-card-dark px-3 py-2 text-xs shadow-card">
      <span className="font-semibold">{p.name}</span>
      <div className="mt-0.5 font-bold tabular-nums">{fmtMoney(p.value)}</div>
    </div>
  )
}

export function AgingDonut({ buckets, acreedor = 0, height = 260 }) {
  const data = AGING_BUCKETS.map((b) => ({
    name: b.label,
    value: Math.round((buckets[b.key] || 0) * 100) / 100,
    color: b.color,
  })).filter((d) => d.value > 0)

  if (acreedor > 0) data.push({ name: 'Acreedores', value: acreedor, color: '#818cf8' })

  const total = data.reduce((a, d) => a + d.value, 0)

  return (
    <div className="flex items-center gap-4">
      <div className="relative" style={{ width: height, height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius="62%"
              outerRadius="88%"
              paddingAngle={2}
              stroke="none"
            >
              {data.map((d) => (
                <Cell key={d.name} fill={d.color} />
              ))}
            </Pie>
            <Tooltip content={<DonutTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="text-center">
            <p className="text-[10px] uppercase tracking-wider text-mut-light dark:text-mut-dark">Deuda total</p>
            <p className="text-lg font-bold tabular-nums">{fmtMoney(total)}</p>
          </div>
        </div>
      </div>
      <ul className="min-w-0 flex-1 space-y-1.5">
        {data.map((d) => {
          const pct = total > 0 ? (d.value / total) * 100 : 0
          return (
            <li key={d.name} className="flex items-center gap-2 text-xs">
              <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: d.color }} />
              <span className="w-16 shrink-0 text-mut-light dark:text-mut-dark">{d.name}</span>
              <span className="tabular-nums font-semibold">{fmtMoney(d.value)}</span>
              <span className="ml-auto tabular-nums text-mut-light dark:text-mut-dark">
                {pct.toLocaleString('es-AR', { maximumFractionDigits: 1 })}%
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
