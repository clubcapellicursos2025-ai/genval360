import { useRef, useState } from 'react'

export function ImportScreen({ onImportFile }) {
  const inputRef = useRef(null)
  const [drag, setDrag] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  async function handleFile(file) {
    if (!file) return
    setBusy(true)
    setError(null)
    try {
      await onImportFile(file)
    } catch (err) {
      setError(err.message || 'No se pudo leer el archivo')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid h-full place-items-center p-4">
      <div className="w-full max-w-lg">
        <div className="text-center">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-primary-50 text-3xl dark:bg-primary-900/40">
            📂
          </div>
          <h2 className="mt-4 font-display text-xl font-semibold text-ink-light dark:text-ink-dark">
            Importar archivo GENVAL
          </h2>
          <p className="mt-1 text-sm text-mut-light dark:text-mut-dark">
            Seleccioná o arrastrá tu archivo <span className="font-medium text-primary-700 dark:text-primary-300">GENVAL.TXT</span> (formato
            SICAR) para cargar la cartera real.
          </p>
        </div>

        <button
          type="button"
          onClick={() => inputRef.current && inputRef.current.click()}
          onDragOver={(e) => {
            e.preventDefault()
            setDrag(true)
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDrag(false)
            handleFile(e.dataTransfer.files && e.dataTransfer.files[0])
          }}
          disabled={busy}
          className={`mt-6 w-full rounded-2xl border-2 border-dashed px-6 py-14 text-center transition-colors ${
            drag
              ? 'border-primary-500 bg-primary-100/60 dark:bg-primary-900/30'
              : 'border-border-light dark:border-border-dark hover:border-primary-400'
          }`}
        >
          <div className="text-4xl">{busy ? '⏳' : '⬆️'}</div>
          <p className="mt-3 text-sm font-medium text-ink-light dark:text-ink-dark">
            {busy ? 'Leyendo y parseando el archivo…' : 'Hacé clic o arrastrá el archivo acá'}
          </p>
          <p className="mt-1 text-xs text-mut-light dark:text-mut-dark">
            .TXT · se analiza 100% en tu navegador, no se sube a ningún servidor
          </p>
        </button>

        <input
          ref={inputRef}
          type="file"
          accept=".txt,.TXT,.genval"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files && e.target.files[0]
            e.target.value = ''
            handleFile(f)
          }}
        />

        {error && (
          <div className="mt-4 rounded-xl border border-danger-200 bg-danger-100/60 px-4 py-3 text-sm text-danger-700 dark:border-danger-900/50 dark:bg-danger-900/20 dark:text-danger-300">
            <p className="font-medium">⚠️ {error}</p>
            <p className="mt-1 text-xs">
              Verificá que el archivo sea un GENVAL en formato SICAR (columnas MORA/VECMTO/CPBT,
              marcas KEYNORT, WELLA, etc.) y reintentá.
            </p>
          </div>
        )}

        <div className="mt-6 grid grid-cols-3 gap-3 text-center text-xs text-mut-light dark:text-mut-dark">
          <div className="rounded-xl border border-border-light p-3 dark:border-border-dark">
            <div className="text-lg">🪙</div>
            <p className="mt-1">Lectura en el navegador</p>
          </div>
          <div className="rounded-xl border border-border-light p-3 dark:border-border-dark">
            <div className="text-lg">📈</div>
            <p className="mt-1">Aging, rankings y reportes al instante</p>
          </div>
          <div className="rounded-xl border border-border-light p-3 dark:border-border-dark">
            <div className="text-lg">🔒</div>
            <p className="mt-1">Sin envío de datos</p>
          </div>
        </div>
      </div>
    </div>
  )
}
