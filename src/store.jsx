import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { KEY, load } from './lib/state'

const Ctx = createContext(null)

export function StoreProvider({ children }) {
  const [S, setS] = useState(load)
  const [msg, setMsg] = useState(null)
  const timer = useRef()

  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(S)) }, [S])

  /** update(rascunho => { ...muta à vontade... }) — trabalha numa cópia e salva. */
  const update = useCallback(fn => setS(prev => { const d = structuredClone(prev); fn(d); return d }), [])
  const toast = useCallback(t => { setMsg(t); clearTimeout(timer.current); timer.current = setTimeout(() => setMsg(null), 2200) }, [])

  return (
    <Ctx.Provider value={{ S, update, replace: setS, toast }}>
      {children}
      {msg && <div className="toast">{msg}</div>}
    </Ctx.Provider>
  )
}

export const useStore = () => useContext(Ctx)
