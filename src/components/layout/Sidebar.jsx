import { NavLink } from 'react-router-dom'
import { cls } from '../../lib/format.js'

export const NAV_ITEMS = [
  { to: '/', icon: '📊', label: 'Command Center', section: 'KPIs y Aging Global', group: 'Tablero' },
  { to: '/cobranzas', icon: '💼', label: 'Gestión de Cobranzas', section: 'Planes y carteras por VEND', group: 'Tablero' },
  { to: '/clientes', icon: '🔍', label: 'Auditoría de Clientes 360°', section: 'Perfil multimarca de deudores', group: 'Tablero' },
  { to: '/analytics', icon: '🗺️', label: 'Analytics & Geolocalización', section: 'Endeudamiento por localidades', group: 'Tablero' },
  { to: '/rankings', icon: '📈', label: 'Rankings de Riesgo', section: 'Top deudores y cuentas acreedoras', group: 'Tablero' },
  { to: '/reportes', icon: '🖨️', label: 'Centro de Reportes', section: 'Hojas de ruta y exportación', group: 'Tablero' },
  {
    to: '/aprobacion-pedidos',
    icon: '✅',
    label: 'Análisis de Deuda por Mora en Cheques',
    section: '🆕 Nueva funcionalidad · mora en cheques',
    badge: 'NUEVO',
    group: 'Tablero',
  },
  { to: '/info-vendedor', icon: '📋', label: 'Info por Vendedor', section: 'Deudas · cuadros · reportes dinámicos', group: 'Comercial' },
  { to: '/asociaciones', icon: '🔗', label: 'Asociaciones', section: 'Cliente ↔ Vendedor · facturas', group: 'Comercial' },
  { to: '/importacion', icon: '📂', label: 'Importación', section: 'GENVAL · vendedores · clientes', group: 'Administración' },
  { to: '/vendedores', icon: '👤', label: 'Vendedores', section: 'CRUD e importación por VEND', group: 'Administración' },
  { to: '/clientes-admin', icon: '🏢', label: 'Clientes', section: 'CRUD e importación de deudores', group: 'Administración' },
]

export function Sidebar({ open, onClose }) {
  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      <aside
        className={cls(
          'fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-border-light dark:border-border-dark bg-card-light dark:bg-card-dark transition-transform lg:static lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex items-center gap-3 border-b border-border-light/70 dark:border-border-dark/70 px-5 py-4">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-primary-600 text-lg font-black text-white shadow-glow dark:bg-primary-700 dark:text-accent-300">
            3
          </div>
          <div className="min-w-0">
            <p className="font-display text-sm font-bold tracking-tight text-ink-light dark:text-ink-dark">
              GENVAL <span className="text-primary-600 dark:text-accent-400">360°</span>
            </p>
            <p className="text-[11px] text-mut-light dark:text-mut-dark">CRM &amp; Audit Dashboard</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map((item, idx) => {
            const showGroup = idx === 0 || item.group !== NAV_ITEMS[idx - 1].group
            return (
              <div key={item.to}>
                {showGroup && (
                  <p className="eyebrow px-3 pb-1 pt-2">{item.group}</p>
                )}
                <NavLink
                  to={item.to}
                  end={item.to === '/'}
                  onClick={onClose}
                  className={({ isActive }) =>
                    cls(
                      'group relative flex items-center gap-3 rounded-lg px-3 py-2.5 transition',
                      isActive
                        ? 'bg-primary-600/10 text-primary-700 ring-1 ring-inset ring-primary-600/25 dark:bg-primary-900/30 dark:text-primary-200 dark:ring-primary-500/30'
                        : 'text-ink-light dark:text-ink-dark hover:bg-card-2-light dark:hover:bg-card-2-dark'
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span
                        className={cls(
                          'absolute inset-y-0 left-0 w-0.5 rounded-r-full bg-primary-600 transition-all dark:bg-accent-400',
                          isActive ? 'scale-y-100 opacity-100' : 'scale-y-0 opacity-0'
                        )}
                      />
                      <span className="text-lg" aria-hidden="true">
                        {item.icon}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">{item.label}</span>
                        <span className="block truncate text-[11px] text-mut-light dark:text-mut-dark">
                          {item.section}
                        </span>
                      </span>
                      {item.badge && (
                        <span className="chip shrink-0 bg-accent-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-accent-700 dark:bg-accent-400/20 dark:text-accent-300">
                          {item.badge}
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              </div>
            )
          })}
        </nav>

        <div className="border-t border-border-light/70 dark:border-border-dark/70 px-5 py-4">
          <p className="text-[11px] leading-relaxed text-mut-light dark:text-mut-dark">
            Universos absorbidos: Keynort · Wella · L'Oréal · Fullsto · Farmavi · SOW
          </p>
        </div>
      </aside>
    </>
  )
}
