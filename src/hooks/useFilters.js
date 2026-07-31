import { useMemo, useState } from 'react'

export function useFilters(rows) {
  const [filters, setFilters] = useState({ desde: '', hasta: '', localidad: '', vendedor: '', marca: '' })

  const options = useMemo(() => {
    const localidades = [...new Set(rows.map((r) => r.localidad).filter(Boolean))].sort()
    const vendedores = [...new Set(rows.map((r) => r.vendor).filter((v) => v != null))].sort((a, b) => a - b)
    const marcas = [...new Set(rows.map((r) => r.brand).filter(Boolean))].sort()
    return { localidades, vendedores, marcas }
  }, [rows])

  const filteredRows = useMemo(() => {
    const { desde, hasta, localidad, vendedor, marca } = filters
    return rows.filter((r) => {
      if (desde && r.fecha && r.fecha < desde) return false
      if (hasta && r.fecha && r.fecha > hasta) return false
      if (localidad && r.localidad !== localidad) return false
      if (vendedor && r.vendor !== Number(vendedor)) return false
      if (marca && r.brand !== marca) return false
      return true
    })
  }, [rows, filters])

  const set = (key, value) => setFilters((f) => ({ ...f, [key]: value }))
  const reset = () => setFilters({ desde: '', hasta: '', localidad: '', vendedor: '', marca: '' })
  const activeCount = Object.values(filters).filter(Boolean).length

  return { filters, set, reset, options, filteredRows, activeCount }
}
