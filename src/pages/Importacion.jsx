import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card } from '../components/ui/Card.jsx'
import { useData } from '../lib/data.jsx'
import { useCatalog } from '../lib/catalog.jsx'
import { supabase, supabaseEnabled } from '../lib/supabase.js'
import { parseVendedoresText, parseClientesText, vendedorTemplate, clienteTemplate, templateFileName } from '../lib/genval/parse-list.js'
import { fmtInt } from '../lib/format.js'

function download(name, content) {
  const blob = new Blob(['\ufeff' + content], { type: 'text/plain;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
}

function ListImportCard({ title, icon, subtitle, onFile, onSync, syncLabel, count, countLabel, result, setResult }) {
  const inputRef = useRef(null)
  const [busy, setBusy] = useState(false)

  async function pick(file) {
    if (!file) return
    setBusy(true)
    setResult(null)
    try {
      const res = await onFile(file)
      setResult(res)
    } catch (err) {
      setResult({ ok: false, message: err.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card
      title={title}
      subtitle={subtitle}
      right={<span className="chip bg-primary-100 text-primary-700 dark:bg-primary-900/40 dark:text-primary-300">{fmtInt(count)} {countLabel}</span>}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".txt,.csv,.TXT,.CSV"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files && e.target.files[0]
          e.target.value = ''
          pick(f)
        }}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current && inputRef.current.click()}
        className="flex w-full flex-col items-center rounded-xl border-2 border-dashed border-border-light px-4 py-8 text-center transition-colors hover:border-primary-400 dark:border-border-dark"
      >
        <span className="text-3xl">{busy ? '⏳' : icon}</span>
        <span className="mt-2 text-sm font-medium text-ink-light dark:text-ink-dark">
          {busy ? 'Leyendo archivo…' : `Importar lista de ${title.toLowerCase()}`}
        </span>
        <span className="mt-1 text-xs text-mut-light dark:text-mut-dark">.txt o .csv · se detecta cabecera y separador automáticamente</span>
      </button>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="btn-ghost text-xs"
          onClick={() => download(templateFileName(title.toLowerCase()), title.toLowerCase().includes('vendedor') ? vendedorTemplate() : clienteTemplate())}
        >
          ⬇️ Descargar plantilla
        </button>
        {onSync && (
          <button type="button" className="btn-ghost text-xs" onClick={onSync}>
            {syncLabel}
          </button>
        )}
      </div>

      {result && (
        <div
          className={
            result.ok === false
              ? 'mt-3 rounded-lg border border-danger-200 bg-danger-100/60 px-3 py-2 text-xs text-danger-700 dark:border-danger-900/50 dark:bg-danger-900/20 dark:text-danger-300'
              : 'mt-3 rounded-lg border border-success-200 bg-success-100/60 px-3 py-2 text-xs text-success-700 dark:border-success-900/50 dark:bg-success-900/20 dark:text-success-300'
          }
        >
          {result.ok === false ? (
            <span>⚠️ {result.message}</span>
          ) : (
            <span>
              ✅ {result.archivo} · {fmtInt(result.total)} filas leídas
              {result.headerDetected !== undefined && (
                <>
                  {result.headerDetected ? ' · cabecera detectada' : ' · sin cabecera (posiciónal)'}
                </>
              )}
              {' · '}
              <b>{fmtInt(result.nuevos)} nuevos</b>, {fmtInt(result.actualizados)} actualizados
              {result.skipped > 0 && ` · ${fmtInt(result.skipped)} omitidas`}
            </span>
          )}
          {result.errors && result.errors.length > 0 && (
            <ul className="mt-1 list-disc pl-4">
              {result.errors.slice(0, 3).map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Card>
  )
}

export function Importacion() {
  const { meta, rows, importGenvalFile, reload } = useData()
  const { vendedores, clientes, importVendedores, importClientes, syncVendedoresFromGenval, syncClientesFromGenval } = useCatalog()
  const navigate = useNavigate()
  const genvalRef = useRef(null)
  const [genvalResult, setGenvalResult] = useState(null)
  const [vendResult, setVendResult] = useState(null)
  const [cliResult, setCliResult] = useState(null)
  const [resetPin, setResetPin] = useState('')
  const [resetConfirm, setResetConfirm] = useState(false)
  const [resetBusy, setResetBusy] = useState(false)
  const [resetResult, setResetResult] = useState(null)

  async function handleReset() {
    if (resetPin !== '123456') {
      setResetResult({ ok: false, message: 'Clave incorrecta.' })
      return
    }
    setResetBusy(true)
    setResetResult(null)
    try {
      if (supabaseEnabled) {
        const { error } = await supabase.rpc('genval_reset_database', { pin: resetPin })
        if (error) throw new Error(error.message)
      }
      localStorage.removeItem('genval360-acciones')
      localStorage.removeItem('genval360.vendedores.v1')
      localStorage.removeItem('genval360.clientes.v1')
      await reload()
      setResetResult({ ok: true, message: 'Base de datos reiniciada desde cero. La app quedó vacía y lista para cargar de nuevo.' })
    } catch (err) {
      setResetResult({ ok: false, message: err.message })
    } finally {
      setResetBusy(false)
      setResetConfirm(false)
      setResetPin('')
    }
  }

  const genvalCodes = rows.length ? [...new Set(rows.map((r) => r.vendor).filter((v) => v != null))] : []
  const genvalClientes = rows.length ? new Set(rows.map((r) => r.nro)) : new Set()

  async function onGenvalFile(file) {
    const parsed = await importGenvalFile(file)
    setGenvalResult({
      ok: true,
      archivo: file.name,
      total: parsed.rows.length,
      headerDetected: true,
    })
  }

  async function onVendFile(file) {
    const text = await file.text()
    const parsed = parseVendedoresText(text)
    if (!parsed.rows.length) throw new Error('No se detectaron vendedores válidos. Revisá la plantilla.')
    const r = importVendedores(parsed.rows)
    return { ...r, actualizados: r.total - r.nuevos, archivo: file.name, ...parsed, ok: true }
  }

  async function onCliFile(file) {
    const text = await file.text()
    const parsed = parseClientesText(text)
    if (!parsed.rows.length) throw new Error('No se detectaron clientes válidos. Revisá la plantilla.')
    const r = importClientes(parsed.rows)
    return { ...r, actualizados: r.total - r.nuevos, archivo: file.name, ...parsed, ok: true }
  }

  function handleSyncVend() {
    if (!rows.length) return
    const res = syncVendedoresFromGenval(rows)
    setVendResult({
      ok: true,
      archivo: 'GENVAL.TXT (sincronización)',
      total: res.totalCodigos,
      nuevos: res.agregados,
      actualizados: res.totalCodigos - res.agregados,
      skipped: 0,
      headerDetected: true,
    })
  }

  function handleSyncCli() {
    if (!rows.length) return
    const res = syncClientesFromGenval(rows)
    setCliResult({
      ok: true,
      archivo: 'GENVAL.TXT (sincronización)',
      total: res.total,
      nuevos: res.total,
      actualizados: 0,
      skipped: 0,
      headerDetected: true,
    })
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-3">
        <Card
          title="Cartera GENVAL"
          subtitle="Comprobantes y deudores del archivo SICAR"
          right={
            meta?.registros ? (
              <span className="chip bg-success-100 text-success-700 dark:bg-success-900/40 dark:text-success-300">{fmtInt(meta.registros)} cbts</span>
            ) : (
              <span className="chip">sin cargar</span>
            )
          }
        >
          <input
            ref={genvalRef}
            type="file"
            accept=".txt,.TXT,.genval"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files && e.target.files[0]
              e.target.value = ''
              if (!f) return
              onGenvalFile(f).catch((err) => setGenvalResult({ ok: false, message: err.message }))
            }}
          />
          <button
            type="button"
            onClick={() => genvalRef.current && genvalRef.current.click()}
            className="flex w-full flex-col items-center rounded-xl border-2 border-dashed border-border-light px-4 py-8 text-center transition-colors hover:border-primary-400 dark:border-border-dark"
          >
            <span className="text-3xl">📄</span>
            <span className="mt-2 text-sm font-medium text-ink-light dark:text-ink-dark">
              {meta?.archivo || 'Seleccionar GENVAL.TXT'}
            </span>
            <span className="mt-1 text-xs text-mut-light dark:text-mut-dark">
              {meta?.registros ? `Cargado: ${meta.registros} comprobantes · ${meta.clientes} clientes` : 'Importá la cartera para ver KPIs, aging y reportes'}
            </span>
          </button>
          {genvalResult && (
            <p
              className={
                genvalResult.ok === false
                  ? 'mt-3 rounded-lg border border-danger-200 bg-danger-100/60 px-3 py-2 text-xs text-danger-700 dark:border-danger-900/50 dark:bg-danger-900/20 dark:text-danger-300'
                  : 'mt-3 rounded-lg border border-success-200 bg-success-100/60 px-3 py-2 text-xs text-success-700 dark:border-success-900/50 dark:bg-success-900/20 dark:text-success-300'
              }
            >
              {genvalResult.ok === false ? `⚠️ ${genvalResult.message}` : `✅ ${genvalResult.archivo} parseado: ${fmtInt(genvalResult.total)} comprobantes`}
            </p>
          )}
          <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs text-mut-light dark:text-mut-dark">
            <div className="rounded-lg border border-border-light p-2 dark:border-border-dark">
              <div className="text-base font-bold text-ink-light dark:text-ink-dark">{fmtInt(vendedores.length)}</div>
              vendedores en catálogo
            </div>
            <div className="rounded-lg border border-border-light p-2 dark:border-border-dark">
              <div className="text-base font-bold text-ink-light dark:text-ink-dark">{genvalCodes.length}</div>
              códigos VEND en cartera
            </div>
            <div className="rounded-lg border border-border-light p-2 dark:border-border-dark">
              <div className="text-base font-bold text-ink-light dark:text-ink-dark">{genvalClientes.size}</div>
              clientes en cartera
            </div>
          </div>
        </Card>

        <ListImportCard
          title="Vendedores"
          subtitle="Asigná datos reales a cada código VEND del archivo"
          icon="👤"
          count={vendedores.length}
          countLabel="vendedores"
          onFile={onVendFile}
          onSync={rows.length ? handleSyncVend : null}
          syncLabel="Sincronizar códigos desde GENVAL"
          result={vendResult}
          setResult={setVendResult}
        />

        <ListImportCard
          title="Clientes"
          subtitle="Datos maestros de clientes (CUIT, contacto, zona)"
          icon="🏢"
          count={clientes.length}
          countLabel="clientes"
          onFile={onCliFile}
          onSync={rows.length ? handleSyncCli : null}
          syncLabel="Sincronizar desde GENVAL"
          result={cliResult}
          setResult={setCliResult}
        />
      </div>

      <Card title="¿Cómo sigue?" subtitle="Flujo recomendado">
        <ol className="grid gap-3 text-sm text-mut-light dark:text-mut-dark md:grid-cols-3">
          <li className="rounded-xl border border-border-light p-3 dark:border-border-dark">
            <span className="font-semibold text-ink-light dark:text-ink-dark">1. Cargá la cartera GENVAL</span>
            <p className="mt-1 text-xs">Importá el TXT del sistema para tener el universo de deudores y comprobantes.</p>
          </li>
          <li className="rounded-xl border border-border-light p-3 dark:border-border-dark">
            <span className="font-semibold text-ink-light dark:text-ink-dark">2. Completá vendedores</span>
            <p className="mt-1 text-xs">
              Importá tu lista o sincronizá los códigos y cargá apellido, nombre y DNI en{' '}
              <button type="button" className="text-primary-600 dark:text-primary-300" onClick={() => navigate('/vendedores')}>
                Vendedores
              </button>
              .
            </p>
          </li>
          <li className="rounded-xl border border-border-light p-3 dark:border-border-dark">
            <span className="font-semibold text-ink-light dark:text-ink-dark">3. Completá clientes</span>
            <p className="mt-1 text-xs">
              Importá tu lista o creá los registros en{' '}
              <button type="button" className="text-primary-600 dark:text-primary-300" onClick={() => navigate('/clientes-admin')}>
                Clientes
              </button>
              .
            </p>
          </li>
        </ol>
      </Card>

      <Card
        title="Zona de riesgo"
        subtitle="Reinicio total de la base de datos"
        right={<span className="chip bg-danger-100 text-danger-700 dark:bg-danger-900/40 dark:text-danger-300">⚠️ irreversible</span>}
      >
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <input
            type="password"
            inputMode="numeric"
            placeholder="Clave de administración"
            value={resetPin}
            onChange={(e) => setResetPin(e.target.value)}
            className="w-full rounded-lg border border-border-light bg-card-2-light px-3 py-2 text-sm text-ink-light outline-none transition focus:border-danger-400 dark:border-border-dark dark:bg-card-2-dark dark:text-ink-dark md:w-64"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={resetBusy}
              onClick={() => {
                if (!resetPin.trim()) {
                  setResetResult({ ok: false, message: 'Ingresá la clave de administración.' })
                  return
                }
                if (!resetConfirm) {
                  setResetConfirm(true)
                  return
                }
                handleReset()
              }}
              className="rounded-lg bg-danger-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-danger-700 disabled:opacity-50"
            >
              {resetBusy ? 'Reiniciando…' : resetConfirm ? '¿Confirmar? Click de nuevo' : 'Limpiar base de datos'}
            </button>
            {resetConfirm && (
              <button
                type="button"
                className="rounded-lg border border-border-light px-4 py-2 text-sm text-mut-light transition hover:bg-card-2-light dark:border-border-dark dark:text-mut-dark dark:hover:bg-card-2-dark"
                onClick={() => setResetConfirm(false)}
              >
                Cancelar
              </button>
            )}
          </div>
        </div>
        <p className="mt-3 text-xs text-mut-light dark:text-mut-dark">
          Borra todos los comprobantes, clientes, vendedores, localidades, marcas y acciones de cobro, y deja la app vacía. {supabaseEnabled ? 'Se ejecuta en Supabase y en el almacenamiento local del navegador.' : 'Sin Supabase configurado: solo limpia el almacenamiento local.'}
        </p>
        {resetResult && (
          <p
            className={
              resetResult.ok === false
                ? 'mt-3 rounded-lg border border-danger-200 bg-danger-100/60 px-3 py-2 text-xs text-danger-700 dark:border-danger-900/50 dark:bg-danger-900/20 dark:text-danger-300'
                : 'mt-3 rounded-lg border border-success-200 bg-success-100/60 px-3 py-2 text-xs text-success-700 dark:border-success-900/50 dark:bg-success-900/20 dark:text-success-300'
            }
          >
            {resetResult.ok === false ? `⚠️ ${resetResult.message}` : `✅ ${resetResult.message}`}
          </p>
        )}
      </Card>
    </div>
  )
}
