import { useState, useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Sidebar } from './Sidebar.jsx'
import { Topbar } from './Topbar.jsx'
import { useData } from '../../lib/data.jsx'
import { useTheme } from '../../hooks/useTheme.js'
import { NAV_ITEMS } from './Sidebar.jsx'
import { EmptyState } from '../ui/StatBar.jsx'
import { ImportScreen } from './ImportScreen.jsx'

export function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { theme, toggle } = useTheme()
  const { status, source, meta, reload, importGenvalFile } = useData()
  const location = useLocation()

  useEffect(() => {
    window.__genvalToggleSidebar = () => setSidebarOpen((o) => !o)
    return () => {
      delete window.__genvalToggleSidebar
    }
  }, [])

  const current = NAV_ITEMS.find(
    (item) => (item.to === '/' && location.pathname === '/') || (item.to !== '/' && location.pathname.startsWith(item.to))
  ) || NAV_ITEMS[0]

  return (
    <div className="flex h-screen overflow-hidden bg-base-light dark:bg-base-dark">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          title={current?.label}
          subtitle={current?.section}
          theme={theme}
          onToggleTheme={toggle}
          source={source}
          onReload={reload}
          onImportFile={importGenvalFile}
          loading={status === 'loading'}
          meta={meta}
        />
        <main className="min-h-0 flex-1 overflow-y-auto p-4 lg:p-6">
          {status === 'empty' && <ImportScreen onImportFile={importGenvalFile} />}
          {status === 'loading' && (
            <div className="grid h-full place-items-center">
              <div className="text-center">
                <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-primary-500 border-t-transparent" />
                <p className="mt-3 text-sm text-mut-light dark:text-mut-dark">Cargando cartera GENVAL…</p>
              </div>
            </div>
          )}
          {status === 'error' && (
            <div className="grid h-full place-items-center">
              <EmptyState
                icon="⚠️"
                title="No se pudieron cargar los datos"
                hint="Revisa las credenciales de Supabase o importa tu archivo GENVAL con el botón 📂 de arriba."
              />
              <button type="button" className="btn-primary" onClick={reload}>
                Reintentar
              </button>
            </div>
          )}
          {status === 'ready' && <Outlet />}
        </main>
      </div>
    </div>
  )
}
