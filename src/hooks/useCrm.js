import { useState, useEffect, useCallback } from 'react'

export function useDebounce(value, delay = 250) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(t)
  }, [value, delay])
  return debounced
}

export function useLocalActions() {
  const [actions, setActions] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('genval360-acciones') || '[]')
    } catch {
      return []
    }
  })

  useEffect(() => {
    localStorage.setItem('genval360-acciones', JSON.stringify(actions))
  }, [actions])

  const addAction = useCallback((action) => {
    setActions((prev) => [
      {
        id: `local-${Date.now()}`,
        created_at: new Date().toISOString(),
        ...action,
      },
      ...prev,
    ])
  }, [])

  const updateAction = useCallback((id, patch) => {
    setActions((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)))
  }, [])

  return { actions, addAction, updateAction }
}
