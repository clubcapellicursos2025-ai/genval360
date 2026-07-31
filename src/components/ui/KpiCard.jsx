import { cls } from '../../lib/format.js'

const TONES = {
  neutral: 'text-ink-light dark:text-ink-dark',
  primary: 'text-primary-600 dark:text-primary-400',
  success: 'text-success-600 dark:text-success-400',
  warning: 'text-warning-600 dark:text-warning-400',
  danger: 'text-danger-600 dark:text-danger-400',
}

const ICON_TONES = {
  neutral: 'bg-primary-50 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400',
  primary: 'bg-primary-50 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400',
  success: 'bg-success-50 dark:bg-success-900/30 text-success-600 dark:text-success-400',
  warning: 'bg-warning-50 dark:bg-warning-900/30 text-warning-600 dark:text-warning-400',
  danger: 'bg-danger-50 dark:bg-danger-900/30 text-danger-600 dark:text-danger-400',
}

export function KpiCard({ label, value, sub, icon, tone = 'neutral', footer }) {
  return (
    <div className="card-hover relative overflow-hidden p-4">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-primary-500/0 via-primary-500/40 to-primary-500/0" />
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="eyebrow">{label}</p>
          <p className={cls('mt-1.5 truncate font-display text-2xl font-semibold tabular-nums tracking-tight', TONES[tone] || TONES.neutral)}>
            {value}
          </p>
          {sub && (
            <p className="mt-1 text-xs text-mut-light dark:text-mut-dark">{sub}</p>
          )}
        </div>
        {icon && (
          <div className={cls('grid h-10 w-10 shrink-0 place-items-center rounded-xl text-lg', ICON_TONES[tone])}>
            {icon}
          </div>
        )}
      </div>
      {footer && <div className="mt-3 border-t border-border-light/70 dark:border-border-dark/70 pt-2">{footer}</div>}
    </div>
  )
}
