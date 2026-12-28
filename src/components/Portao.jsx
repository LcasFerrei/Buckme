import { useState } from 'react'
import { useStore } from '../store'
import Logo from './Logo'

/** Só mostra o app depois do login e com os dados da nuvem resolvidos. */
export default function Portao({ children }) {
  const { status } = useStore()
  const [abriu, setAbriu] = useState(false)
  if (!abriu && ['ok', 'salvando', 'offline'].includes(status)) setAbriu(true)

  if (status === 'login') return <Login />
  if (status === 'conflito') return <Conflito />
  if (!abriu) return <div className="portao"><Logo /></div>
  return children
}

function Login() {
  const { sync } = useStore()
  const [erro, setErro] = useState(null)
  const [indo, setIndo] = useState(false)
  const entrar = async e => {
    e.preventDefault()
    setIndo(true); setErro(null)
    const falha = await sync.entrar(new FormData(e.currentTarget).get('senha'))
    if (falha) { setErro(falha); setIndo(false) }
  }
  return <div className="portao">
    <Logo />
    <form className="card" onSubmit={entrar}>
      <label>Senha<input name="senha" type="password" autoComplete="current-password" required autoFocus /></label>
      {erro && <div className="neg" role="alert">{erro}</div>}
      <button className="b" disabled={indo}>{indo ? 'Entrando…' : 'Entrar'}</button>
    </form>
  </div>
}

function Conflito() {
  const { sync } = useStore()
  const quando = sync.atualizadoNaNuvem && new Date(sync.atualizadoNaNuvem).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
  return <div className="portao">
    <Logo />
    <div className="card">
      <h2>Qual versão vale?</h2>
      <p className="mut">Os dados deste aparelho são diferentes dos que estão na nuvem{quando && `, salvos em ${quando}`}. A versão que você não escolher será perdida.</p>
      <button className="b" onClick={() => sync.resolver('nuvem')}>Usar os da nuvem</button>
      <button className="s" onClick={() => sync.resolver('local')}>Usar os deste aparelho</button>
    </div>
  </div>
}
