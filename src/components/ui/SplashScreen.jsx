import { useEffect, useRef, useState } from 'react'

const BRANDS = ['Keynort', 'Wella', "L'Oréal", 'Fullsto', 'Farmavi', 'SOW']

function useProgress(ms, steps = 24) {
  const [progress, setProgress] = useState(0)
  useEffect(() => {
    let p = 0
    const interval = setInterval(() => {
      p += 1
      setProgress(Math.min(100, Math.round((p / steps) * 100)))
      if (p >= steps) clearInterval(interval)
    }, ms / steps)
    return () => clearInterval(interval)
  }, [ms, steps])
  return progress
}

export function SplashScreen({ onDone, duration = 1800 }) {
  const [hidden, setHidden] = useState(false)
  const progress = useProgress(duration)
  const doneRef = useRef(false)

  useEffect(() => {
    const t = setTimeout(() => {
      setHidden(true)
      doneRef.current = true
    }, duration + 300)
    return () => clearTimeout(t)
  }, [duration])

  useEffect(() => {
    if (hidden) {
      const t = setTimeout(() => onDone && onDone(), 600)
      return () => clearTimeout(t)
    }
  }, [hidden, onDone])

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-[#0B1410] transition-all duration-600 ${
        hidden ? 'pointer-events-none scale-105 opacity-0' : 'opacity-100'
      }`}
    >
      {/* Fondo decorativo: radios sutiles de pino + rejilla */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,rgba(33,129,95,0.16),transparent_62%)]" />
        <div className="absolute -left-40 -top-40 h-[28rem] w-[28rem] rounded-full bg-primary-600/10 blur-3xl" />
        <div className="absolute -bottom-40 -right-40 h-[28rem] w-[28rem] rounded-full bg-accent-500/5 blur-3xl" />
        <div
          className="absolute inset-0 opacity-[0.05]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />
      </div>

      <div className="relative flex flex-col items-center">
        {/* Marca: tile grafito + "3" en cal + anillo fino de pino */}
        <div className="relative mb-8 flex items-center justify-center">
          <span className="absolute inline-flex h-20 w-20 rounded-2xl border border-primary-500/30 animate-splash-pulse-ring" />
          <div className="relative grid h-20 w-20 place-items-center rounded-2xl border border-primary-500/40 bg-[#101F1A] font-display text-3xl font-bold text-accent-400 shadow-glow">
            3
            <span className="absolute inset-0 rounded-2xl ring-1 ring-inset ring-white/10" />
          </div>
        </div>

        {/* Wordmark */}
        <h1 className="font-display text-3xl font-bold tracking-tight text-[#E6EFEA]">
          GENVAL <span className="text-accent-400">360°</span>
        </h1>
        <p className="mt-2 text-xs font-medium uppercase tracking-[0.22em] text-[#93A69C]">
          CRM &amp; Audit Dashboard
        </p>

        {/* Barra de progreso "cometa" */}
        <div className="relative mt-10 w-72">
          <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="relative h-full rounded-full bg-primary-500 transition-[width] duration-300 ease-out"
              style={{ width: `${progress}%` }}
            >
              <span
                className="absolute -right-1.5 top-1/2 h-3 w-3 -translate-y-1/2 rounded-full bg-accent-400 shadow-[0_0_12px_rgba(201,229,64,0.9)]"
                style={{ left: '100%' }}
              />
            </div>
          </div>
          <div className="mt-2.5 flex items-center justify-between text-[11px] font-medium text-[#93A69C]">
            <span>Inicializando plataforma…</span>
            <span className="tabular-nums text-[#E6EFEA]">{progress}%</span>
          </div>
        </div>

        {/* Marcas */}
        <div className="mt-12 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10px] uppercase tracking-[0.18em] text-[#5C6E66]">
          {BRANDS.map((b, i) => (
            <span key={b} className="flex items-center">
              {i > 0 && <span className="mr-3 h-1 w-1 rounded-full bg-[#24392F]" />}
              {b}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}
