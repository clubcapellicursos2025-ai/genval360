import { cls } from '../../lib/format.js'

export function EmptyState({ icon = '📭', title, hint }) {
  return (
    <div className="grid place-items-center rounded-xl border border-dashed border-border-light dark:border-border-dark px-4 py-12 text-center">
      <div className="grid h-12 w-12 place-items-center rounded-xl bg-primary-50 text-2xl dark:bg-primary-900/30">{icon}</div>
      <p className="mt-3 font-display text-sm font-semibold text-ink-light dark:text-ink-dark">{title}</p>
      {hint && <p className="mt-1 max-w-sm text-xs text-mut-light dark:text-mut-dark">{hint}</p>}
    </div>
  )
}

const TONES = {
  primary: '#21815F',
  success: '#2E9E6F',
  warning: '#D97A06',
  danger: '#CF3A54',
  neutral: '#94A3B8',
}

export function StatBar({ label, value, pct, color, tone = 'primary' }) {
  const fill = color || TONES[tone] || TONES.primary
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="truncate pr-2 text-mut-light dark:text-mut-dark">{label}</span>
        <span className="font-semibold tabular-nums">{value}</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-border-light dark:bg-border-dark">
        <div
          className="h-full rounded-full transition-all"
          style={{ width: `${Math.min(100, pct)}%`, backgroundColor: fill }}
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
