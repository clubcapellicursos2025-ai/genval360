import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const supabaseEnabled = Boolean(url && anonKey)

export const supabase = supabaseEnabled
  ? createClient(url, anonKey)
  : null

export function supabaseRowToGenvalRow(row) {
  return {
    brand: row.brand_code || row.brand,
    vendor: row.vendedor_id ?? row.vendor,
    cliente: (row.cliente_nombre || row.cliente || '').toUpperCase(),
    nro: row.cliente_id || row.nro,
    localidad: (row.localidad || '').toUpperCase(),
    domicilio: (row.domicilio || '').toUpperCase(),
    mora: row.mora ?? 0,
    vecmto: row.vecmto,
    cbt: row.cbt,
    fecha: row.fecha,
    importe: Number(row.importe) || 0,
    pagos: Number(row.pagos) || 0,
    saldo: Number(row.saldo) || 0,
    fp: row.fp || 'H',
    ultpag: row.ultpag,
    creditor: Boolean(row.creditor) || Number(row.saldo) < 0,
    refKey: `${row.cliente_id || row.nro || ''}|${row.cbt || ''}|${row.fecha || ''}`,
  }
}
