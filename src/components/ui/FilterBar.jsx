import { cls } from '../../lib/format.js'

export function FilterBar({ options, filters, set, reset, activeCount, compact = false }) {
  const select = (key, label, values, placeholder) => (
    <label className={cls(compact ? 'w-full lg:w-44' : 'w-full sm:w-48')}>
      <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-mut-light dark:text-mut-dark">
        {label}
      </span>
      <select
        className="input py-1.5"
        value={filters[key] || ''}
        onChange={(e) => set(key, e.target.value)}
      >
        <option value="">{placeholder}</option>
        {values.map((v) => (
          <option key={v} value={v}>
            {v}
          </option>
        ))}
      </select>
    </label>
  )

  return (
    <div className="card mb-4 p-3">
      <div className={cls('flex flex-wrap items-end gap-3', compact && 'flex-wrap')}>
        <label className="w-full sm:w-40">
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-mut-light dark:text-mut-dark">
            Desde
          </span>
          <input
            type="date"
            className="input py-1.5"
            value={filters.desde}
            onChange={(e) => set('desde', e.target.value)}
          />
        </label>
        <label className="w-full sm:w-40">
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-mut-light dark:text-mut-dark">
            Hasta
          </span>
          <input
            type="date"
            className="input py-1.5"
            value={filters.hasta}
            onChange={(e) => set('hasta', e.target.value)}
          />
        </label>
        {select('localidad', 'Localidad', options.localidades, 'Todas las localidades')}
        {select('vendedor', 'Vendedor', options.vendedores.map(String), 'Todos los vendedores')}
        {select('marca', 'Marca de origen', options.marcas, 'Todas las marcas')}
        <button
          type="button"
          className="btn-ghost"
          onClick={reset}
          disabled={activeCount === 0}
        >
          Limpiar {activeCount > 0 && <span className="chip bg-primary-500/15 text-primary-600 dark:text-primary-300">{activeCount}</span>}
        </button>
      </div>
    </div>
  )
}
