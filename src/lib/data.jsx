import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react'
import { supabase, supabaseEnabled, supabaseRowToGenvalRow } from './supabase.js'
import {
  computePortfolio,
  byBrand,
  byLocalidad,
  topDeudores,
  riskSegments,
  cuentasAcreedoras,
  clientProfile,
} from './genval/metrics.js'
import { vendorStats, buildActionPlan, buildTaskList } from './genval/vendors.js'
import { parseGenvalText, todayISO } from './genval/parser.js'

const DataContext = createContext(null)

async function loadFromSupabase() {
  const { data, error } = await supabase
    .from('genval_comprobantes')
    .select(
      `*,
       cliente:genval_clientes(nombre, localidad, domicilio),
       brand:genval_brands(code),
       vendedor:genval_vendedores(id)`
    )
    .order('fecha', { ascending: false })
    .limit(50000)

  if (error) throw new Error(`Supabase: ${error.message}`)

  const rows = (data || []).map((r) =>
    supabaseRowToGenvalRow({
      ...r,
      cliente_nombre: r.cliente?.nombre,
      localidad: r.cliente?.localidad,
      domicilio: r.cliente?.domicilio,
      brand_code: r.brand?.code,
      vendedor_id: r.vendedor_id ?? r.vendedor?.id ?? r.vendedor,
    })
  )

  const maxFecha = rows.reduce((m, r) => (r.fecha && r.fecha > m ? r.fecha : m), '')
  return { rows, refDate: maxFecha || todayISO() }
}

export function DataProvider({ children }) {
  const [state, setState] = useState({
    status: 'empty',
    source: null,
    rows: [],
    refDate: null,
    error: null,
    meta: null,
  })

  const reload = useCallback(async () => {
    if (!supabaseEnabled) {
      setState({
        status: 'empty',
        source: null,
        rows: [],
        refDate: null,
        error: null,
        meta: null,
      })
      return
    }
    setState((s) => ({ ...s, status: 'loading', error: null }))
    try {
      const { rows, refDate } = await loadFromSupabase()
      setState({
        status: 'ready',
        source: 'supabase',
        rows,
        refDate,
        error: null,
        meta: { registros: rows.length, mensaje: 'Datos en vivo desde Supabase' },
      })
    } catch (err) {
      setState((s) => ({
        ...s,
        status: 'error',
        error: err.message,
        rows: [],
        refDate: null,
      }))
    }
  }, [])

  const importGenvalFile = useCallback(async (file) => {
    const text = typeof file === 'string' ? file : await file.text()
    const parsed = parseGenvalText(text)
    if (!parsed.rows.length) {
      throw new Error('El archivo no contiene comprobantes GENVAL válidos (se esperaba formato SICAR).')
    }
    const nombre = typeof file === 'string' ? 'GENVAL.TXT' : file.name
    setState({
      status: 'ready',
      source: 'archivo',
      rows: parsed.rows,
      refDate: parsed.refDate || todayISO(),
      error: null,
      meta: {
        registros: parsed.rows.length,
        clientes: parsed.clientes,
        omitidas: parsed.skipped,
        marcas: parsed.brandsFound,
        archivo: nombre,
        mensaje: `Cartera real importada de ${nombre}`,
      },
    })
    return parsed
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  const value = useMemo(() => {
    const { rows, refDate, status, source } = state
    const ready = status === 'ready'

    const derived = ready
      ? {
          portfolio: computePortfolio(rows, refDate),
          byBrand: byBrand(rows, refDate),
          byLocalidad: byLocalidad(rows, refDate),
          topDeudores: topDeudores(rows, refDate),
          risk: riskSegments(rows, refDate),
          acreedoras: cuentasAcreedoras(rows, refDate),
          vendorStats: vendorStats(rows, refDate),
          planes: buildActionPlan(rows, refDate),
          tareas: buildTaskList(rows, refDate),
        }
      : null

    return {
      ...state,
      ready,
      derived,
      planByVendor: (v) => (ready ? buildActionPlan(rows, refDate, v) : []),
      tareasByVendor: (v) => (ready ? buildTaskList(rows, refDate, v) : []),
      reload,
      importGenvalFile,
    }
  }, [state, reload, importGenvalFile])

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

export function useData() {
  const ctx = useContext(DataContext)
  if (!ctx) throw new Error('useData debe usarse dentro de <DataProvider>')
  return ctx
}

export function useClientProfile(clienteId) {
  const { rows, refDate } = useData()
  return useMemo(() => {
    if (!clienteId || !rows.length) return null
    const scoped = rows.filter((r) => (r.nro || '').toUpperCase() === String(clienteId).toUpperCase())
    if (!scoped.length) return null
    return clientProfile(scoped, refDate)
  }, [clienteId, rows, refDate])
}
