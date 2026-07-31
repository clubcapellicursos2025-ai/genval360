import { cls } from '../../lib/format.js'

export function EmptyState({ icon = '📭', title, hint }) {
  return (
    <div className="grid place-items-center rounded-xl border border-dashed border-border-light dark:border-border-dark px-4 py-12 text-center">
      <div className="text-3xl">{icon}</div>
      <p className="mt-2 text-sm font-medium text-ink-light dark:text-ink-dark">{title}</p>
      {hint && <p className="mt-1 max-w-sm text-xs text-mut-light dark:text-mut-dark">{hint}</p>}
    </div>
  )
}

export function StatBar({ label, value, pct, color = '#6366f1' }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="truncate pr-2 text-mut-light dark:text-mut-dark">{label}</span>
        <span className="font-semibold tabular-nums">{value}</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-border-light dark:bg-border-dark">
        <div
          className="h-full rounded-full transition-all"
          style={{ width: `${Math.min(100, pct)}%`, backgroundColor: color }}
        />
      </div>
    </div>
  )
}

export function Skeleton() {
  return (
    <div className="animate-pulse space-y-2">
      <div className="h-4 w-1/3 rounded bg-border-light dark:bg-border-dark" />
      <div className="h-8 w-2/3 rounded bg-border-light dark:bg-border-dark" />
    </div>
  )
}
