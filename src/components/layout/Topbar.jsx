import { useRef, useState } from 'react'
import { cls } from '../../lib/format.js'

export function Topbar({ title, subtitle, theme, onToggleTheme, source, onReload, onImportFile, loading, meta }) {
  const inputRef = useRef(null)
  const [importError, setImportError] = useState(null)
  const [busy, setBusy] = useState(false)

  const chipLabel = loading
    ? 'Cargando…'
    : source === 'supabase'
      ? '● Supabase'
      : source === 'archivo'
        ? `📄 ${meta?.archivo || 'Archivo'}`
        : 'Sin datos'

  const chipTone = source === 'supabase' ? 'success' : source === 'archivo' ? 'primary' : 'warning'

  async function onPick(e) {
    const file = e.target.files && e.target.files[0]
    e.target.value = ''
    if (!file) return
    setBusy(true)
    setImportError(null)
    try {
      await onImportFile(file)
    } catch (err) {
      setImportError(err.message || 'No se pudo leer el archivo')
    } finally {
      setBusy(false)
    }
  }

  return (
    <header className="glass sticky top-0 z-20 border-b border-border-light/70 dark:border-border-dark/70">
      <div className="flex items-center gap-3 px-4 py-3 lg:px-6">
        <button
          type="button"
          className="btn-icon lg:hidden"
          onClick={() => window.__genvalToggleSidebar && window.__genvalToggleSidebar()}
          aria-label="Abrir menú"
        >
          ☰
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-lg font-semibold tracking-tight text-ink-light dark:text-ink-dark">
            {title}
          </h1>
          {subtitle && (
            <p className="truncate text-xs text-mut-light dark:text-mut-dark">{subtitle}</p>
          )}
        </div>

        <span
          className={cls(
            'chip hidden sm:inline-flex',
            chipTone === 'success'
              ? 'bg-success-100 text-success-700 dark:bg-success-900/40 dark:text-success-300'
              : chipTone === 'primary'
                ? 'bg-primary-100 text-primary-700 dark:bg-primary-900/40 dark:text-primary-300'
                : 'bg-warning-100 text-warning-700 dark:bg-warning-900/40 dark:text-warning-300'
          )}
        >
          {chipLabel}
        </span>

        <input
          ref={inputRef}
          type="file"
          accept=".txt,.TXT,.genval"
          className="hidden"
          onChange={onPick}
        />
        <button
          type="button"
          className="btn-icon"
          onClick={() => inputRef.current && inputRef.current.click()}
          disabled={loading || busy}
          title="Importar archivo GENVAL"
        >
          {busy ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-primary-500 border-t-transparent" /> : '📂'}
        </button>

        <button
          type="button"
          className="btn-icon"
          onClick={onReload}
          disabled={loading || busy}
          title="Recargar datos"
        >
          ⟳
        </button>

        <button
          type="button"
          className="btn-icon"
          onClick={onToggleTheme}
          title="Cambiar tema"
          aria-label="Cambiar tema"
        >
          {theme === 'dark' ? '☀️' : '🌙'}
        </button>
      </div>
      {importError && (
        <div className="flex items-center gap-2 px-4 pb-2 text-xs text-danger-600 dark:text-danger-400">
          <span>⚠️</span>
          <span>{importError}</span>
        </div>
      )}
    </header>
  )
}
