import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import Icon from './Icon'
import { FORMS } from '../forms'

const Ctx = createContext(null)

/**
 * Painel que sobe de baixo com um formulário.
 * Aberto a partir do menu "O que você quer lançar?" ou da lista de parcelas, ganha a seta de voltar.
 * Uso: const { open } = useSheet(); open('gasto') ou open('compra', { cartaoId })
 */
export function SheetProvider({ children }) {
  const [sheet, setSheet] = useState(null) // { kind, props, k }
  const [closing, setClosing] = useState(false)

  const open = useCallback((kind, props = {}) => { setClosing(false); setSheet(s => ({ kind, props, k: Date.now(), volta: s && s.kind !== kind && ['menu', 'parcelas', 'carteira'].includes(s.kind) ? s : null })) }, [])
  const close = useCallback(() => { setClosing(true); setTimeout(() => { setSheet(null); setClosing(false) }, 200) }, [])

  useEffect(() => {
    if (!sheet) return
    const onKey = e => { if (e.key === 'Escape') close() }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
  }, [sheet, close])

  const F = sheet && FORMS[sheet.kind]
  const title = F && (typeof F.title === 'function' ? F.title(sheet.props) : F.title)

  return (
    <Ctx.Provider value={{ open, close }}>
      {children}
      {F && (
        <div className={'sheet-bg' + (closing ? ' out' : '')} onClick={close}>
          <div className={'sheet' + (closing ? ' out' : '')} onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={title}>
            <div className="sheet-grip" />
            <div className="sheet-head">
              {sheet.volta && <button className="x" onClick={() => open(sheet.volta.kind, sheet.volta.props)} aria-label="Voltar" title="Voltar"><Icon n="left" s={20} /></button>}
              <h2>{title}</h2>
              <button className="x" onClick={close} aria-label="Fechar"><Icon n="x" s={20} /></button>
            </div>
            <F.C key={sheet.k} {...sheet.props} close={close} open={open} />
          </div>
        </div>
      )}
    </Ctx.Provider>
  )
}

export const useSheet = () => useContext(Ctx)
