import { useMemo, useRef, useState } from 'react'
import { Card } from '../components/ui/Card.jsx'
import { DataTable } from '../components/ui/DataTable.jsx'
import { Badge } from '../components/ui/Badge.jsx'
import { Modal } from '../components/ui/Modal.jsx'
import { useData } from '../lib/data.jsx'
import { useCatalog } from '../lib/catalog.jsx'
import { parseVendedoresText } from '../lib/genval/parse-list.js'
import { fmtMoney, fmtInt, cls } from '../lib/format.js'

const emptyForm = { codigo: '', apellido: '', nombre: '', dni: '', email: '', telefono: '', zona: '', activo: true }

export function VendedoresAdmin() {
  const { rows } = useData()
  const { vendedores, saveVendedor, deleteVendedor, importVendedores, syncVendedoresFromGenval, vendedorByCodigo } = useCatalog()

  const [q, setQ] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [editing, setEditing] = useState(null)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState(null)
  const fileRef = useRef(null)

  const { cartera, genvalCodes } = useMemo(() => {
    const cartera = {}
    const genvalCodes = new Set()
    for (const r of rows) {
      if (r.vendor == null) continue
      genvalCodes.add(r.vendor)
      cartera[r.vendor] = cartera[r.vendor] || { saldo: 0, cbts: 0, cuentas: new Set() }
      const e = cartera[r.vendor]
      e.cbts += 1
      e.saldo += r.saldo
      e.cuentas.add(r.nro)
    }
    for (const v of Object.values(cartera)) v.cuentas = v.cuentas.size
    return { cartera, genvalCodes }
  }, [rows])

  const all = useMemo(() => {
    const list = vendedores.map((v) => ({
      ...v,
      enCartera: genvalCodes.has(v.codigo),
      saldo: cartera[v.codigo]?.saldo || 0,
      cbts: cartera[v.codigo]?.cbts || 0,
      cuentas: cartera[v.codigo]?.cuentas || 0,
      sinDatos: false,
    }))
    for (const c of genvalCodes) {
      if (!list.some((v) => v.codigo === c)) {
        list.push({ codigo: c, sinDatos: true, saldo: cartera[c].saldo, cbts: cartera[c].cbts, cuentas: cartera[c].cuentas })
      }
    }
    return list.sort((a, b) => a.codigo - b.codigo)
  }, [vendedores, genvalCodes, cartera])

  const openNew = () => {
    setForm(emptyForm)
    setEditing(null)
    setError(null)
    setFormOpen(true)
  }

  const openEdit = (v) => {
    setForm({
      codigo: v.codigo,
      apellido: v.apellido || '',
      nombre: v.nombre || '',
      dni: v.dni || '',
      email: v.email || '',
      telefono: v.telefono || '',
      zona: v.zona || '',
      activo: v.activo !== false,
    })
    setEditing(v.codigo)
    setError(null)
    setFormOpen(true)
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    const code = parseInt(form.codigo, 10)
    if (!code || code < 1 || code > 999) {
      setError('El código debe ser un número entre 1 y 999')
      return
    }
    if (editing == null && vendedorByCodigo(code)) {
      setError(`El código ${code} ya existe en el catálogo`)
      return
    }
    saveVendedor(form)
    setFormOpen(false)
    setNotice(`Vendedor ${code} guardado`)
    window.setTimeout(() => setNotice(null), 3000)
  }

  const handleDelete = (v) => {
    if (!window.confirm(`¿Eliminar el vendedor ${v.codigo} (${v.apellido || ''} ${v.nombre || ''})?`)) return
    deleteVendedor(v.codigo)
    setNotice(`Vendedor ${v.codigo} eliminado`)
    window.setTimeout(() => setNotice(null), 3000)
  }

  async function onImportFile(file) {
    const text = await file.text()
    const parsed = parseVendedoresText(text)
    if (!parsed.rows.length) throw new Error('No se detectaron vendedores válidos')
    const r = importVendedores(parsed.rows)
    setNotice(`Importados ${r.total} vendedores (${r.nuevos} nuevos)`)
    window.setTimeout(() => setNotice(null), 4000)
  }

  function handleSync() {
    if (!rows.length) return
    const r = syncVendedoresFromGenval(rows)
    setNotice(`Sincronizados ${r.totalCodigos} códigos de VEND desde GENVAL (${r.agregados} nuevos)`)
    window.setTimeout(() => setNotice(null), 4000)
  }

  const columns = [
    { key: 'codigo', label: 'Código', width: '70px' },
    {
      key: 'nombre',
      label: 'Apellido y Nombre',
      render: (v) => {
        if (v.sinDatos) {
          return (
            <div>
              <span className="font-medium text-ink-light dark:text-ink-dark">Sin datos cargados</span>
              <p className="text-xs text-mut-light dark:text-mut-dark">Hacé clic en ✏️ para cargar apellido, nombre y DNI</p>
            </div>
          )
        }
        return (
          <div>
            <span className="font-medium text-ink-light dark:text-ink-dark">
              {v.apellido} {v.nombre}
            </span>
            <p className="text-xs text-mut-light dark:text-mut-dark">DNI: {v.dni || '—'}</p>
          </div>
        )
      },
    },
    { key: 'email', label: 'Contacto', render: (v) => <span className="text-xs">{v.email || '—'}<br />{v.telefono || ''}</span> },
    { key: 'zona', label: 'Zona', render: (v) => <Badge tone="slate">{v.zona || '—'}</Badge> },
    {
      key: 'activo',
      label: 'Estado',
      render: (v) => (v.sinDatos ? <Badge tone="amber">en cartera</Badge> : v.activo ? <Badge tone="green">activo</Badge> : <Badge tone="red">inactivo</Badge>),
    },
    {
      key: 'saldo',
      label: 'Cartera',
      align: 'right',
      render: (v) => (
        <div className="text-right">
          <span className="font-semibold tabular-nums">{fmtMoney(v.saldo)}</span>
          <p className="text-xs text-mut-light dark:text-mut-dark">
            {fmtInt(v.cbts)} cbts · {fmtInt(v.cuentas)} cuentas
          </p>
        </div>
      ),
    },
    {
      key: 'acciones',
      label: '',
      align: 'right',
      sortable: false,
      render: (v) => (
        <div className="flex justify-end gap-1">
          <button type="button" className="btn-ghost px-2 py-1 text-xs" onClick={() => openEdit(v)} title="Editar">
            ✏️
          </button>
          {!v.sinDatos && (
            <button type="button" className="btn-ghost px-2 py-1 text-xs" onClick={() => handleDelete(v)} title="Eliminar">
              🗑️
            </button>
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      {notice && (
        <div className="rounded-lg border border-success-200 bg-success-100/60 px-3 py-2 text-xs text-success-700 dark:border-success-900/50 dark:bg-success-900/20 dark:text-success-300">
          ✅ {notice}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-ink-light dark:text-ink-dark">
            Catálogo de vendedores <span className="text-mut-light dark:text-mut-dark">({fmtInt(vendedores.length)} con datos)</span>
          </h2>
          <p className="text-xs text-mut-light dark:text-mut-dark">
            {fmtInt(all.length)} códigos totales · {genvalCodes.size} presentes en la cartera GENVAL
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            type="search"
            className="input w-56"
            placeholder="Buscar por nombre, DNI, código…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <input ref={fileRef} type="file" accept=".txt,.csv,.TXT,.CSV" className="hidden" onChange={(e) => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (f) onImportFile(f).catch((err) => setNotice(`⚠️ ${err.message}`)); }} />
          <button type="button" className="btn-ghost" onClick={() => fileRef.current && fileRef.current.click()}>
            📂 Importar
          </button>
          {rows.length > 0 && (
            <button type="button" className="btn-ghost" onClick={handleSync}>
              ↻ Sincronizar con GENVAL
            </button>
          )}
          <button type="button" className="btn-primary" onClick={openNew}>
            + Nuevo vendedor
          </button>
        </div>
      </div>

      <Card bodyClassName="p-0 h-[calc(100vh-220px)]">
        <DataTable
          columns={columns}
          data={all}
          search={q}
          searchKeys="apellido,nombre,dni,email,codigo"
          pageSize={15}
          rowKey={(r) => `v${r.codigo}`}
          emptyText="No hay vendedores. Importá una lista o creá uno nuevo."
        />
      </Card>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing != null ? 'Editar vendedor' : 'Nuevo vendedor'}
        subtitle="Los datos se asocian al código VEND del archivo GENVAL"
      >
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-3 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-mut-light dark:text-mut-dark">Código VEND *</span>
              <input
                type="number"
                min="1"
                max="999"
                className="input"
                value={form.codigo}
                disabled={editing != null}
                onChange={(e) => setForm({ ...form, codigo: e.target.value })}
                required
              />
            </label>
            <label className="block col-span-2">
              <span className="mb-1 block text-xs font-semibold text-mut-light dark:text-mut-dark">Zona</span>
              <input className="input" value={form.zona} onChange={(e) => setForm({ ...form, zona: e.target.value })} placeholder="Ej.: TUCUMAN" />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-mut-light dark:text-mut-dark">Apellido</span>
              <input className="input" value={form.apellido} onChange={(e) => setForm({ ...form, apellido: e.target.value })} placeholder="GÓMEZ" />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-mut-light dark:text-mut-dark">Nombre</span>
              <input className="input" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} placeholder="JUAN CARLOS" />
            </label>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-mut-light dark:text-mut-dark">DNI</span>
              <input className="input" value={form.dni} onChange={(e) => setForm({ ...form, dni: e.target.value })} placeholder="27123456" />
            </label>
            <label className="block col-span-2">
              <span className="mb-1 block text-xs font-semibold text-mut-light dark:text-mut-dark">Email</span>
              <input type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="correo@empresa.com" />
            </label>
          </div>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-mut-light dark:text-mut-dark">Teléfono</span>
            <input className="input" value={form.telefono} onChange={(e) => setForm({ ...form, telefono: e.target.value })} placeholder="381 555 1234" />
          </label>
          <label className="flex items-center gap-2 text-sm text-ink-light dark:text-ink-dark">
            <input type="checkbox" className="checkbox" checked={form.activo} onChange={(e) => setForm({ ...form, activo: e.target.checked })} />
            Vendedor activo
          </label>
          {error && <p className="rounded-lg border border-danger-200 bg-danger-100/60 px-3 py-2 text-xs text-danger-700 dark:border-danger-900/50 dark:bg-danger-900/20 dark:text-danger-300">⚠️ {error}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" className="btn-ghost" onClick={() => setFormOpen(false)}>
              Cancelar
            </button>
            <button type="submit" className="btn-primary">
              Guardar
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
