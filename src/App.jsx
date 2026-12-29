import { useEffect, useMemo, useState } from 'react'
import { useStore } from './store'
import { eventosGoogle } from './lib/agenda'
import { sincronizarGoogle, useGoogle } from './lib/google'
import { hoje } from './lib/format'
import { caminho, lerRota } from './lib/rota'
import Icon from './components/Icon'
import Logo from './components/Logo'
import { SheetProvider, useSheet } from './components/Sheet'
import { DialogProvider, useDialog } from './components/Dialog'
import Inicio from './views/Inicio'
import Extrato from './views/Extrato'
import Contas from './views/Contas'
import Uber from './views/Uber'
import Metas from './views/Metas'
import Moto from './views/Moto'
import Ajustes from './views/Ajustes'
import Agenda from './views/Agenda'

const VIEWS = { inicio: Inicio, extrato: Extrato, contas: Contas, uber: Uber, metas: Metas, moto: Moto, agenda: Agenda, ajustes: Ajustes }
const NAV = [['inicio', 'home', 'Início'], ['extrato', 'list', 'Extrato'], ['contas', 'receipt', 'Contas'], ['agenda', 'calendar', 'Agenda'], ['uber', 'car', 'Uber'], ['metas', 'target', 'Metas'], ['moto', 'moto', 'Moto']]
const TITULOS = {
  inicio: ['Visão geral', 'Quanto você tem hoje'], extrato: ['Extrato', 'Entradas e gastos do dia a dia'],
  contas: ['Contas', 'Contas do mês, futuras, cartões e empréstimos'], uber: ['Uber', 'Ganhos extras e pra onde vai o lucro'],
  agenda: ['Agenda', 'Eventos, contas e datas do mês num só lugar'], metas: ['Metas', 'Projetos e caixinhas'], moto: ['Moto', 'Quilometragem e manutenção'], ajustes: ['Ajustes', 'Salário, distribuição e backup'],
}

export default function App() {
  return <DialogProvider><SheetProvider><Shell /></SheetProvider></DialogProvider>
}

function Shell() {
  // route: { tab, ...parâmetros } — ex.: go('contas', { seg: 'cartao', cartao: id })
  // a rota fica no endereço do navegador: F5 mantém a página, e o "voltar" funciona
  const [route, setRoute] = useState(() => ({ ...lerRota(), k: 0 }))
  const { open } = useSheet()
  const go = (tab, params = {}) => {
    const r = { tab, ...params }, url = caminho(r)
    if (url !== location.pathname + location.search) history.pushState(null, '', url)
    setRoute({ ...r, k: Date.now() }); window.scrollTo(0, 0)
  }
  useEffect(() => {
    // endereço antigo/inválido vira o certo, sem criar entrada nova no histórico
    const url = caminho(route)
    if (url !== location.pathname + location.search) history.replaceState(null, '', url)
    const voltar = () => setRoute({ ...lerRota(), k: Date.now() })
    addEventListener('popstate', voltar)
    return () => removeEventListener('popstate', voltar)
  }, [])
  // Google Agenda vinculado: alguns segundos depois de mudar algo da agenda ou das contas, manda pro Google (só o que mudou)
  const { S } = useStore()
  const g = useGoogle()
  const paraGoogle = useMemo(() => g?.vinculado ? JSON.stringify(eventosGoogle(S, hoje())) : '', [S, g?.vinculado])
  useEffect(() => {
    if (!paraGoogle) return
    const t = setTimeout(() => sincronizarGoogle(JSON.parse(paraGoogle)), 6000)
    return () => clearTimeout(t)
  }, [paraGoogle])
  const View = VIEWS[route.tab]
  const [titulo, sub] = TITULOS[route.tab]

  return <div className="app">
    {/* menu lateral — só no computador */}
    <aside className="side">
      <Logo />
      <button className="b new" onClick={() => open('menu')}><Icon n="plus" s={18} /> Novo lançamento</button>
      {NAV.map(([t, i, l]) => (
        <button key={t} className={'side-item' + (route.tab === t ? ' on' : '')} onClick={() => go(t)}><Icon n={i} s={20} />{l}</button>
      ))}
      <button className={'side-item side-bottom' + (route.tab === 'ajustes' ? ' on' : '')} onClick={() => go('ajustes')}><Icon n="sliders" s={20} />Ajustes</button>
      <BotaoSair />
    </aside>

    <div className="content">
      <header>
        <Logo className="mobile-only" />
        <div className="desktop-only"><h1 className="page-title">{titulo}</h1><div className="page-sub">{sub}</div></div>
        <button className={'g mobile-only' + (route.tab === 'ajustes' ? ' on' : '')} onClick={() => go('ajustes')} aria-label="Ajustes"><Icon n="sliders" s={20} /></button>
      </header>
      <main><div className="view" key={route.k}><View go={go} route={route} /></div></main>
    </div>

    {/* celular */}
    {route.tab !== 'ajustes' && <button className="fab" onClick={() => open('menu')} aria-label="Novo lançamento"><Icon n="plus" s={26} /></button>}
    <nav>
      {NAV.map(([t, i, l]) => (
        <button key={t} className={route.tab === t ? 'on' : ''} onClick={() => go(t)}><Icon n={i} s={22} /><span>{l}</span></button>
      ))}
    </nav>
  </div>
}

/** Sair da conta (só apaga a cópia deste aparelho depois de tudo estar salvo na nuvem). */
export function BotaoSair({ className = 'side-item' }) {
  const { sync, toast } = useStore()
  const dlg = useDialog()
  const sair = async () => {
    if (!await dlg.confirmar({ titulo: 'Sair da conta?', texto: 'Seus dados continuam salvos na nuvem. Pra voltar, é só entrar de novo.', ok: 'Sair', icone: 'logout' })) return
    if (!await sync.sair()) toast('Ainda não salvou na nuvem. Tente de novo.')
  }
  return <button className={className} onClick={sair}><Icon n="logout" s={20} />Sair</button>
}
