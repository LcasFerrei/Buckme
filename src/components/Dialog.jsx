import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import Icon from './Icon'

const Ctx = createContext(null)
const CANCELA = { confirmar: false, escolher: null, form: null, avisar: true }

/**
 * Modal padrão do app (substitui alert/confirm/prompt do navegador). Tudo devolve uma Promise:
 *   await dlg.confirmar({ titulo, texto, ok, perigo, icone })      -> true | false
 *   await dlg.escolher({ titulo, texto, opcoes: [{ v, label, desc }] }) -> v | null
 *   await dlg.form({ titulo, texto, campos: [{ name, label, valor, tipo }], ok }) -> { campos } | null
 *   await dlg.avisar({ titulo, texto })
 * tipo do campo: 'money' | 'km' | 'date' | 'password' | 'text'; com `opcoes: [[v, label]]` vira uma lista
 */
export function DialogProvider({ children }) {
  const [d, setD] = useState(null)
  const resolver = useRef(null)

  const abrir = useCallback((tipo, opts) => new Promise(resolve => {
    resolver.current = resolve
    setD({ tipo, ...opts, k: Date.now() + Math.random() })
  }), [])

  const fechar = useCallback(valor => {
    const r = resolver.current; resolver.current = null
    setD(cur => {
      if (!cur) return cur
      const k = cur.k
      setTimeout(() => setD(c => (c && c.k === k ? null : c)), 180) // some depois da animação, sem apagar um modal novo
      return { ...cur, saindo: true }
    })
    r?.(valor)
  }, [])

  useEffect(() => {
    if (!d || d.saindo) return
    const onKey = e => { if (e.key === 'Escape') fechar(CANCELA[d.tipo]) }
    document.addEventListener('keydown', onKey)
    const antes = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = antes }
  }, [d, fechar])

  const api = useMemo(() => ({
    confirmar: o => abrir('confirmar', o),
    escolher: o => abrir('escolher', o),
    form: o => abrir('form', o),
    avisar: o => abrir('avisar', o),
  }), [abrir])

  return (
    <Ctx.Provider value={api}>
      {children}
      {d && (
        <div className={'sheet-bg dlg-bg' + (d.saindo ? ' out' : '')} onClick={() => fechar(CANCELA[d.tipo])}>
          <div className={'sheet dlg' + (d.saindo ? ' out' : '')} role="alertdialog" aria-modal="true" aria-label={d.titulo} onClick={e => e.stopPropagation()}>
            {d.icone && <div className={'dlg-ico' + (d.perigo ? ' perigo' : '')}><Icon n={d.icone} s={22} /></div>}
            <h2>{d.titulo}</h2>
            {d.texto && <p className="dlg-txt">{d.texto}</p>}

            {d.tipo === 'form' && (
              <form className="f" onSubmit={e => { e.preventDefault(); fechar(Object.fromEntries(new FormData(e.currentTarget))) }}>
                {d.campos.map((c, i) => (
                  <label key={c.name} className={c.meia ? '' : 'full'}>{c.label}
                    {c.opcoes ? <select name={c.name} defaultValue={c.valor}>{c.opcoes.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select> : <input name={c.name} defaultValue={c.valor ?? ''} placeholder={c.placeholder} autoFocus={i === 0}
                      type={c.tipo === 'date' || c.tipo === 'password' ? c.tipo : 'text'}
                      inputMode={c.tipo === 'money' ? 'decimal' : c.tipo === 'km' ? 'numeric' : undefined}
                      className={c.tipo === 'money' && d.campos.length === 1 ? 'money' : undefined} />}
                  </label>
                ))}
                <div className="dlg-btns full">
                  <button type="button" className="s" onClick={() => fechar(null)}>Cancelar</button>
                  <button className="b">{d.ok || 'Salvar'}</button>
                </div>
              </form>
            )}

            {d.tipo === 'confirmar' && (
              <div className="dlg-btns">
                <button className="s" onClick={() => fechar(false)}>{d.cancelar || 'Cancelar'}</button>
                <button className={'b' + (d.perigo ? ' perigo' : '')} autoFocus onClick={() => fechar(true)}>{d.ok || 'Confirmar'}</button>
              </div>
            )}

            {d.tipo === 'escolher' && (
              <div className="dlg-opcoes">
                {d.opcoes.map(o => (
                  <button key={o.v} className="dlg-op" onClick={() => fechar(o.v)}><b>{o.label}</b>{o.desc && <small>{o.desc}</small>}</button>
                ))}
                <button className="s" onClick={() => fechar(null)}>Cancelar</button>
              </div>
            )}

            {d.tipo === 'avisar' && (
              <div className="dlg-btns"><button className="b" autoFocus onClick={() => fechar(true)}>{d.ok || 'Entendi'}</button></div>
            )}
          </div>
        </div>
      )}
    </Ctx.Provider>
  )
}

export const useDialog = () => useContext(Ctx)
