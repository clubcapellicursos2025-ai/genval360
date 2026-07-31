import { useMemo, useRef, useState } from 'react'
import { Card } from '../components/ui/Card.jsx'
import { DataTable } from '../components/ui/DataTable.jsx'
import { Badge } from '../components/ui/Badge.jsx'
import { Modal } from '../components/ui/Modal.jsx'
import { useData } from '../lib/data.jsx'
import { useCatalog } from '../lib/catalog.jsx'
import { parseClientesText } from '../lib/genval/parse-list.js'
import { fmtMoney, fmtInt } from '../lib/format.js'

const emptyForm = { nro: '', nombre: '', cuit: '', localidad: '', domicilio: '', telefono: '', email: '', zona: '', vendedor: '', estado: 'activo' }

export function ClientesAdmin() {
  const { rows } = useData()
  const { clientes, vendedores, saveCliente, deleteCliente, importClientes, syncClientesFromGenval, vendedorByCodigo } = useCatalog()

  const [q, setQ] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [editing, setEditing] = useState(null)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState(null)
  const fileRef = useRef(null)

  const { cartera, genvalClientes } = useMemo(() => {
    const cartera = {}
    const genvalClientes = new Map()
    for (const r of rows) {
      cartera[r.nro] = cartera[r.nro] || { saldo: 0, cbts: 0 }
      cartera[r.nro].cbts += 1
      cartera[r.nro].saldo += r.saldo
      if (!genvalClientes.has(r.nro)) genvalClientes.set(r.nro, r)
    }
    return { cartera, genvalClientes }
  }, [rows])

  const all = useMemo(() => {
    const list = clientes.map((c) => ({
      ...c,
      enCartera: genvalClientes.has(c.nro),
      saldo: cartera[c.nro]?.saldo || 0,
      cbts: cartera[c.nro]?.cbts || 0,
    }))
    for (const [nro, r] of genvalClientes) {
      if (!list.some((c) => c.nro === nro)) {
        list.push({
          nro,
          nombre: r.cliente || '',
          cuit: r.cuit || '',
          localidad: r.localidad || '',
          domicilio: r.domicilio || '',
          telefono: '',
          email: '',
          zona: '',
          vendedor: r.vendor ?? null,
          estado: 'activo',
          enCartera: true,
          saldo: cartera[nro]?.saldo || 0,
          cbts: cartera[nro]?.cbts || 0,
          sinCatalogar: true,
        })
      }
    }
    return list.sort((a, b) => String(a.nro).localeCompare(String(b.nro), 'es', { numeric: true }))
  }, [clientes, genvalClientes, cartera])

  const openNew = () => {
    setForm(emptyForm)
    setEditing(null)
    setError(null)
    setFormOpen(true)
  }

  const openEdit = (c) => {
    setForm({
      nro: c.nro,
      nombre: c.nombre || '',
      cuit: c.cuit || '',
      localidad: c.localidad || '',
      domicilio: c.domicilio || '',
      telefono: c.telefono || '',
      email: c.email || '',
      zona: c.zona || '',
      vendedor: c.vendedor ?? '',
      estado: c.estado || 'activo',
    })
    setEditing(c.nro)
    setError(null)
    setFormOpen(true)
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!form.nro.trim()) {
      setError('El número de cliente es obligatorio')
      return
    }
    if (editing == null && clientes.some((c) => c.nro === form.nro.trim())) {
      setError(`El cliente ${form.nro} ya existe en el catálogo`)
      return
    }
    saveCliente(form)
    setFormOpen(false)
    setNotice(`Cliente ${form.nro} guardado`)
    window.setTimeout(() => setNotice(null), 3000)
  }

  const handleDelete = (c) => {
    if (!window.confirm(`¿Eliminar el cliente ${c.nro} (${c.nombre}) del catálogo?`)) return
    deleteCliente(c.nro)
    setNotice(`Cliente ${c.nro} eliminado`)
    window.setTimeout(() => setNotice(null), 3000)
  }

  async function onImportFile(file) {
    const text = await file.text()
    const parsed = parseClientesText(text)
    if (!parsed.rows.length) throw new Error('No se detectaron clientes válidos')
    const r = importClientes(parsed.rows)
    setNotice(`Importados ${r.total} clientes (${r.nuevos} nuevos)`)
    window.setTimeout(() => setNotice(null), 4000)
  }

  function handleSync() {
    if (!rows.length) return
    const r = syncClientesFromGenval(rows)
    setNotice(`Sincronizados ${r.total} clientes desde GENVAL`)
    window.setTimeout(() => setNotice(null), 4000)
  }

  const vendSelect = (
    <select
      className="input"
      value={form.vendedor}
      onChange={(e) => setForm({ ...form, vendedor: e.target.value })}
    >
      <option value="">Sin asignar</option>
      {vendedores.map((v) => (
        <option key={v.codigo} value={v.codigo}>
          VEND {v.codigo} · {v.apellido} {v.nombre}
        </option>
      ))}
    </select>
  )

  const columns = [
    { key: 'nro', label: 'Nro', width: '90px' },
    {
      key: 'nombre',
      label: 'Cliente',
      render: (c) => (
        <div>
          <span className="font-medium text-ink-light dark:text-ink-dark">{c.nombre || '—'}</span>
          <p className="text-xs text-mut-light dark:text-mut-dark">{c.cuit ? `CUIT ${c.cuit}` : 'sin CUIT'}</p>
        </div>
      ),
    },
    { key: 'localidad', label: 'Localidad', render: (c) => <span className="text-xs">{c.localidad || '—'}</span> },
    {
      key: 'contacto',
      label: 'Contacto',
      render: (c) => (
        <span className="text-xs">
          {c.telefono || '—'}
          <br />
          {c.email || ''}
        </span>
      ),
    },
    {
      key: 'vendedor',
      label: 'Vendedor',
      render: (c) => {
        const v = c.vendedor != null && vendedorByCodigo(c.vendedor)
        return v ? (
          <Badge tone="indigo">{`VEND ${v.codigo}`}</Badge>
        ) : c.vendedor != null ? (
          <Badge tone="slate">{`VEND ${c.vendedor}`}</Badge>
        ) : (
          <span className="text-mut-light dark:text-mut-dark">—</span>
        )
      },
    },
    {
      key: 'estado',
      label: 'Estado',
      render: (c) =>
        c.sinCatalogar ? (
          <Badge tone="amber">del archivo</Badge>
        ) : c.estado === 'inactivo' ? (
          <Badge tone="red">inactivo</Badge>
        ) : (
          <Badge tone="green">activo</Badge>
        ),
    },
    {
      key: 'saldo',
      label: 'Deuda',
      align: 'right',
      render: (c) => (
        <div className="text-right">
          <span className={c.saldo < 0 ? 'font-semibold tabular-nums text-success-600' : 'font-semibold tabular-nums'}>{fmtMoney(c.saldo)}</span>
          <p className="text-xs text-mut-light dark:text-mut-dark">{fmtInt(c.cbts)} cbts</p>
        </div>
      ),
    },
    {
      key: 'acciones',
      label: '',
      align: 'right',
      sortable: false,
      render: (c) => (
        <div className="flex justify-end gap-1">
          <button type="button" className="btn-ghost px-2 py-1 text-xs" onClick={() => openEdit(c)} title="Editar">
            ✏️
          </button>
          {!c.sinCatalogar && (
            <button type="button" className="btn-ghost px-2 py-1 text-xs" onClick={() => handleDelete(c)} title="Eliminar">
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
            Catálogo de clientes <span className="text-mut-light dark:text-mut-dark">({fmtInt(clientes.length)} catalogados)</span>
          </h2>
          <p className="text-xs text-mut-light dark:text-mut-dark">
            {fmtInt(all.length)} registros totales · {genvalClientes.size} presentes en la cartera GENVAL
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input type="search" className="input w-56" placeholder="Buscar por nombre, nro, CUIT…" value={q} onChange={(e) => setQ(e.target.value)} />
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
            + Nuevo cliente
          </button>
        </div>
      </div>

      <Card bodyClassName="p-0 h-[calc(100vh-220px)]">
        <DataTable
          columns={columns}
          data={all}
          search={q}
          searchKeys="nro,nombre,cuit,localidad,telefono,email"
          pageSize={15}
          rowKey={(r) => `c${r.nro}`}
          emptyText="No hay clientes. Importá una lista o creá uno nuevo."
        />
      </Card>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing != null ? 'Editar cliente' : 'Nuevo cliente'}
        subtitle="Datos maestros del deudor"
        wide
      >
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-3 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-mut-light dark:text-mut-dark">Nro cliente *</span>
              <input className="input" value={form.nro} disabled={editing != null} onChange={(e) => setForm({ ...form, nro: e.target.value })} placeholder="10013" required />
            </label>
            <label className="block col-span-2">
              <span className="mb-1 block text-xs font-semibold text-mut-light dark:text-mut-dark">Razón social / Nombre</span>
              <input className="input" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} placeholder="GALARZA ELBA" />
            </label>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-mut-light dark:text-mut-dark">CUIT</span>
              <input className="input" value={form.cuit} onChange={(e) => setForm({ ...form, cuit: e.target.value })} placeholder="23269316314" />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-mut-light dark:text-mut-dark">Teléfono</span>
              <input className="input" value={form.telefono} onChange={(e) => setForm({ ...form, telefono: e.target.value })} placeholder="381 422 0000" />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-mut-light dark:text-mut-dark">Email</span>
              <input type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="correo@mail.com" />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-mut-light dark:text-mut-dark">Localidad</span>
              <input className="input" value={form.localidad} onChange={(e) => setForm({ ...form, localidad: e.target.value })} placeholder="S.M. TUCUMAN" />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-mut-light dark:text-mut-dark">Domicilio</span>
              <input className="input" value={form.domicilio} onChange={(e) => setForm({ ...form, domicilio: e.target.value })} placeholder="MONTEAGUDO 1639" />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-mut-light dark:text-mut-dark">Zona</span>
              <input className="input" value={form.zona} onChange={(e) => setForm({ ...form, zona: e.target.value })} placeholder="TUCUMAN" />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-mut-light dark:text-mut-dark">Vendedor asignado</span>
              {vendSelect}
            </label>
          </div>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-mut-light dark:text-mut-dark">Estado</span>
            <select className="input" value={form.estado} onChange={(e) => setForm({ ...form, estado: e.target.value })}>
              <option value="activo">Activo</option>
              <option value="inactivo">Inactivo</option>
            </select>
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
