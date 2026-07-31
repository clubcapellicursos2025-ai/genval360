import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react'
import { parseVendedoresText, parseClientesText } from './genval/parse-list.js'

const CatalogContext = createContext(null)

const LS_VEND = 'genval360.vendedores.v1'
const LS_CLI = 'genval360.clientes.v1'

function loadLS(key) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : []
  } catch (e) {
    return []
  }
}

function persist(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch (e) {
    /* storage lleno o no disponible */
  }
}

export function normalizeVendedor(v) {
  return {
    codigo: Number(v.codigo) || null,
    apellido: String(v.apellido || '').trim().toUpperCase(),
    nombre: String(v.nombre || '').trim().toUpperCase(),
    dni: String(v.dni || '').trim(),
    email: String(v.email || '').trim(),
    telefono: String(v.telefono || '').trim(),
    zona: String(v.zona || '').trim().toUpperCase(),
    activo: v.activo !== false,
  }
}

export function normalizeCliente(c) {
  return {
    nro: String(c.nro || '').trim(),
    nombre: String(c.nombre || '').trim().toUpperCase(),
    cuit: String(c.cuit || '').trim().replace(/\D/g, ''),
    localidad: String(c.localidad || '').trim().toUpperCase(),
    domicilio: String(c.domicilio || '').trim().toUpperCase(),
    telefono: String(c.telefono || '').trim(),
    email: String(c.email || '').trim(),
    zona: String(c.zona || '').trim().toUpperCase(),
    vendedor: c.vendedor != null ? Number(c.vendedor) : null,
    estado: c.estado === 'inactivo' ? 'inactivo' : 'activo',
  }
}

export function vendedorLabel(v) {
  const n = [v?.apellido, v?.nombre].filter(Boolean).join(' ').trim()
  return n || `VEND ${v?.codigo ?? ''}`.trim()
}

export function CatalogProvider({ children }) {
  const [vendedores, setVendedores] = useState(() => loadLS(LS_VEND))
  const [clientes, setClientes] = useState(() => loadLS(LS_CLI))

  useEffect(() => persist(LS_VEND, vendedores), [vendedores])
  useEffect(() => persist(LS_CLI, clientes), [clientes])

  const saveVendedor = useCallback((v) => {
    const nv = normalizeVendedor(v)
    if (nv.codigo == null) throw new Error('El código de vendedor es obligatorio')
    setVendedores((prev) => {
      const idx = prev.findIndex((x) => x.codigo === nv.codigo)
      if (idx === -1) return [...prev, nv].sort((a, b) => a.codigo - b.codigo)
      const next = [...prev]
      next[idx] = nv
      return next
    })
    return nv
  }, [])

  const deleteVendedor = useCallback((codigo) => {
    setVendedores((prev) => prev.filter((x) => x.codigo !== Number(codigo)))
  }, [])

  const importVendedores = useCallback((list) => {
    const rows = (list || []).map(normalizeVendedor).filter((v) => v.codigo != null)
    setVendedores((prev) => {
      const map = new Map(prev.map((v) => [v.codigo, v]))
      let nuevos = 0
      for (const r of rows) {
        if (!map.has(r.codigo)) nuevos += 1
        map.set(r.codigo, { ...map.get(r.codigo), ...r })
      }
      return [...map.values()].sort((a, b) => a.codigo - b.codigo)
    })
    return { nuevos, total: rows.length }
  }, [])

  const syncVendedoresFromGenval = useCallback((rows) => {
    const codes = [...new Set(rows.map((r) => r.vendor).filter((v) => v != null))]
    let agregados = 0
    setVendedores((prev) => {
      const have = new Set(prev.map((v) => v.codigo))
      const toAdd = codes.filter((c) => !have.has(c)).map((c) => ({
        codigo: c,
        apellido: '',
        nombre: `VEND ${c}`,
        dni: '',
        email: '',
        telefono: '',
        zona: '',
        activo: true,
      }))
      agregados = toAdd.length
      return [...prev, ...toAdd].sort((a, b) => a.codigo - b.codigo)
    })
    return { agregados, totalCodigos: codes.length }
  }, [])

  const saveCliente = useCallback((c) => {
    const nc = normalizeCliente(c)
    if (!nc.nro) throw new Error('El número de cliente es obligatorio')
    setClientes((prev) => {
      const idx = prev.findIndex((x) => x.nro === nc.nro)
      if (idx === -1) return [...prev, nc].sort((a, b) => String(a.nro).localeCompare(String(b.nro), 'es', { numeric: true }))
      const next = [...prev]
      next[idx] = nc
      return next
    })
    return nc
  }, [])

  const deleteCliente = useCallback((nro) => {
    setClientes((prev) => prev.filter((x) => x.nro !== String(nro)))
  }, [])

  const importClientes = useCallback((list) => {
    const rows = (list || []).map(normalizeCliente).filter((c) => c.nro)
    setClientes((prev) => {
      const map = new Map(prev.map((c) => [c.nro, c]))
      let nuevos = 0
      for (const r of rows) {
        if (!map.has(r.nro)) nuevos += 1
        map.set(r.nro, { ...map.get(r.nro), ...r })
      }
      return [...map.values()].sort((a, b) => String(a.nro).localeCompare(String(b.nro), 'es', { numeric: true }))
    })
    return { nuevos, total: rows.length }
  }, [])

  const syncClientesFromGenval = useCallback((rows) => {
    const byNro = new Map()
    for (const r of rows) {
      const existing = byNro.get(r.nro)
      if (!existing) byNro.set(r.nro, r)
    }
    setClientes((prev) => {
      const map = new Map(prev.map((c) => [c.nro, c]))
      for (const r of byNro.values()) {
        const patch = {
          nro: r.nro,
          nombre: r.cliente || map.get(r.nro)?.nombre || '',
          cuit: r.cuit || map.get(r.nro)?.cuit || '',
          localidad: r.localidad || map.get(r.nro)?.localidad || '',
          domicilio: r.domicilio || map.get(r.nro)?.domicilio || '',
          vendedor: r.vendor ?? map.get(r.nro)?.vendedor ?? null,
          estado: map.get(r.nro)?.estado || 'activo',
        }
        map.set(r.nro, { ...map.get(r.nro), ...patch })
      }
      return [...map.values()].sort((a, b) => String(a.nro).localeCompare(String(b.nro), 'es', { numeric: true }))
    })
    return { total: byNro.size }
  }, [])

  const value = useMemo(
    () => ({
      vendedores,
      clientes,
      saveVendedor,
      deleteVendedor,
      importVendedores,
      syncVendedoresFromGenval,
      saveCliente,
      deleteCliente,
      importClientes,
      syncClientesFromGenval,
      vendedorLabel: (v) => vendedorLabel(v),
      vendedorByCodigo: (code) => vendedores.find((v) => v.codigo === Number(code)),
    }),
    [vendedores, clientes, saveVendedor, deleteVendedor, importVendedores, syncVendedoresFromGenval, saveCliente, deleteCliente, importClientes, syncClientesFromGenval]
  )

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>
}

export function useCatalog() {
  const ctx = useContext(CatalogContext)
  if (!ctx) throw new Error('useCatalog debe usarse dentro de <CatalogProvider>')
  return ctx
}
