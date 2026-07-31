import { cls } from '../../lib/format.js'

export function Modal({ open, onClose, title, subtitle, children, wide = false }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div
        className={cls(
          'relative w-full overflow-hidden rounded-2xl border border-border-light bg-card-light shadow-popover dark:border-border-dark dark:bg-card-dark',
          wide ? 'max-w-2xl' : 'max-w-lg'
        )}
      >
        <header className="flex items-start justify-between gap-3 border-b border-border-light/70 px-5 py-4 dark:border-border-dark/70">
          <div className="min-w-0">
            <h3 className="font-display text-base font-semibold text-ink-light dark:text-ink-dark">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-mut-light dark:text-mut-dark">{subtitle}</p>}
          </div>
          <button type="button" className="btn-ghost -mr-1 -mt-1" onClick={onClose} aria-label="Cerrar">
            ✕
          </button>
        </header>
        <div className="max-h-[70vh] overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  )
}
