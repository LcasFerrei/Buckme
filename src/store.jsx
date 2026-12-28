import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { KEY, load } from './lib/state'
import { criarSync } from './lib/sync'

const Ctx = createContext(null)

export function StoreProvider({ children }) {
  const [S, setS] = useState(load)
  const [status, setStatus] = useState('carregando')
  const [msg, setMsg] = useState(null)
  const timer = useRef()

  const atual = useRef(S) // sempre o estado mais novo, mesmo antes de a tela redesenhar
  const aplicar = useCallback(d => { atual.current = d; localStorage.setItem(KEY, JSON.stringify(d)); setS(d) }, [])
  const [sync] = useState(() => criarSync({ ler: () => atual.current, aplicar, avisar: setStatus }))
  useEffect(() => sync.iniciar(), [sync])

  const replace = useCallback(d => { aplicar(d); sync.mudou() }, [aplicar, sync])

  /** update(rascunho => { ...muta à vontade... }) — trabalha numa cópia, salva aqui e manda pra nuvem. */
  const update = useCallback(fn => { const d = structuredClone(atual.current); fn(d); replace(d) }, [replace])
  const toast = useCallback(t => { setMsg(t); clearTimeout(timer.current); timer.current = setTimeout(() => setMsg(null), 2200) }, [])

  return (
    <Ctx.Provider value={{ S, update, replace, toast, sync, status }}>
      {children}
      {msg && <div className="toast">{msg}</div>}
    </Ctx.Provider>
  )
}

export const useStore = () => useContext(Ctx)
