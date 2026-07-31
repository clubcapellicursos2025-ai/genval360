import { useMemo, useState } from 'react'
import { cls } from '../../lib/format.js'

function SortIcon({ dir }) {
  if (dir === 'asc') return <span className="text-primary-500">▲</span>
  if (dir === 'desc') return <span className="text-primary-500">▼</span>
  return <span className="text-mut-light/40 dark:text-mut-dark/40">↕</span>
}

/**
 * Tabla virtual de alta densidad: ordenable, paginada, con búsqueda.
 * @param {object} props
 * @param {Array<object>} props.columns [{ key, label, sortable, align, width, render }]
 * @param {Array<object>} props.data
 * @param {string} [props.searchKeys] comma separated keys to search
 * @param {string} [props.search]
 * @param {number} [props.pageSize]
 * @param {(row)=>void} [props.onRowClick]
 * @param {string} [props.rowKey]
 */
export function DataTable({
  columns,
  data = [],
  search,
  searchKeys,
  pageSize = 12,
  onRowClick,
  rowKey = (r) => r.id,
  emptyText = 'Sin resultados',
}) {
  const [sortKey, setSortKey] = useState(null)
  const [sortDir, setSortDir] = useState('asc')
  const [page, setPage] = useState(0)

  const filtered = useMemo(() => {
    let rows = data
    if (search && searchKeys) {
      const q = search.toLowerCase()
      rows = rows.filter((r) =>
        searchKeys
          .split(',')
          .map((k) => k.trim())
          .some((k) => String(r[k] ?? '').toLowerCase().includes(q))
      )
    }
    return rows
  }, [data, search, searchKeys])

  const sorted = useMemo(() => {
    if (!sortKey) return filtered
    const col = columns.find((c) => c.key === sortKey)
    const get = col?.sortValue || col?.render || ((r) => r[sortKey])
    return [...filtered].sort((a, b) => {
      const av = get(a)
      const bv = get(b)
      if (av == null && bv == null) return 0
      if (av == null) return 1
      if (bv == null) return -1
      const cmp = typeof av === 'number' ? av - bv : String(av).localeCompare(String(bv), 'es', { numeric: true })
      return sortDir === 'asc' ? cmp : -cmp
    })
  }, [filtered, sortKey, sortDir, columns])

  const pages = Math.max(1, Math.ceil(sorted.length / pageSize))
  const safePage = Math.min(page, pages - 1)
  const visible = sorted.slice(safePage * pageSize, safePage * pageSize + pageSize)

  const toggleSort = (key) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortDir('asc')
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 overflow-auto">
        <table className="table-dense w-full border-collapse">
          <thead>
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={cls(col.align === 'right' && 'text-right', col.width && `w-[${col.width}]`)}
                  style={col.width ? { width: col.width } : undefined}
                >
                  <button
                    type="button"
                    className={cls(
                      'inline-flex items-center gap-1 uppercase tracking-wider',
                      col.sortable !== false && 'hover:text-primary-500'
                    )}
                    onClick={() => col.sortable !== false && toggleSort(col.key)}
                  >
                    {col.label}
                    {col.sortable !== false && <SortIcon dir={sortKey === col.key ? sortDir : null} />}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((row, i) => (
              <tr key={rowKey(row, i)} onClick={onRowClick ? () => onRowClick(row) : undefined}>
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={cls(
                      col.align === 'right' && 'text-right tabular-nums',
                      col.render ? col.className : '',
                      onRowClick && 'cursor-pointer'
                    )}
                  >
                    {col.render ? col.render(row, i) : String(row[col.key] ?? '—')}
                  </td>
                ))}
              </tr>
            ))}
            {visible.length === 0 && (
              <tr>
                <td colSpan={columns.length} className="px-3 py-10 text-center text-sm text-mut-light dark:text-mut-dark">
                  {emptyText}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {sorted.length > pageSize && (
        <footer className="flex items-center justify-between border-t border-border-light/70 dark:border-border-dark/70 px-3 py-2 text-xs text-mut-light dark:text-mut-dark">
          <span>
            {sorted.length.toLocaleString('es-AR')} registros · página {safePage + 1}/{pages}
          </span>
          <div className="flex gap-1">
            <button
              type="button"
              className="btn-ghost px-2 py-1 text-xs"
              disabled={safePage === 0}
              onClick={() => setPage(safePage - 1)}
            >
              ‹
            </button>
            <button
              type="button"
              className="btn-ghost px-2 py-1 text-xs"
              disabled={safePage >= pages - 1}
              onClick={() => setPage(safePage + 1)}
            >
              ›
            </button>
          </div>
        </footer>
      )}
    </div>
  )
}
