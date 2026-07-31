import { cls } from '../../lib/format.js'

export function Card({ title, subtitle, right, children, className = '', bodyClassName = '' }) {
  return (
    <section className={cls('card', className)}>
      {(title || right) && (
        <header className="flex items-start justify-between gap-3 border-b border-border-light/70 dark:border-border-dark/70 px-4 py-3">
          <div>
            {title && (
              <h3 className="text-sm font-semibold text-ink-light dark:text-ink-dark">{title}</h3>
            )}
            {subtitle && (
              <p className="mt-0.5 text-xs text-mut-light dark:text-mut-dark">{subtitle}</p>
            )}
          </div>
          {right}
        </header>
      )}
      <div className={cls('p-4', bodyClassName)}>{children}</div>
    </section>
  )
}
