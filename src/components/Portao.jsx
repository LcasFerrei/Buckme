import { useState } from 'react'
import { useStore } from '../store'
import { mascaraTelefone, problemaSenha, SENHA_MIN } from '../lib/conta'
import Logo from './Logo'
import Icon from './Icon'

/** Só mostra o app depois do login e com os dados da nuvem resolvidos. */
export default function Portao({ children }) {
  const { status } = useStore()
  const [abriu, setAbriu] = useState(false)
  if (!abriu && ['ok', 'salvando', 'offline'].includes(status)) setAbriu(true)

  if (status === 'login') return <Entrada />
  if (status === 'conflito') return <Conflito />
  if (!abriu) return <div className="portao"><Logo /></div>
  return children
}

const VANTAGENS = [
  ['card', 'Contas, cartões e faturas', 'Tudo que vence no mês, num lugar só'],
  ['moto', 'Uber e moto', 'Quanto sobra de verdade em cada corrida'],
  ['calendar', 'Agenda e avisos', 'Lembrete no celular antes de cada conta'],
]

function Entrada() {
  const { sync } = useStore()
  const [modo, setModo] = useState('entrar')
  const [erro, setErro] = useState(null)
  const [indo, setIndo] = useState(false)
  const [ver, setVer] = useState(false)
  const [tel, setTel] = useState('')
  const [senha, setSenha] = useState('')

  const trocar = m => { setModo(m); setErro(null); setVer(false) }

  const enviar = async e => {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget))
    if (modo === 'criar') {
      const ruim = problemaSenha(f.senha)
      if (ruim) return setErro({ erro: ruim, campo: 'senha' })
    }
    setIndo(true); setErro(null)
    const falha = modo === 'entrar'
      ? await sync.entrar(f.login, f.senha)
      : await sync.cadastrar({ nome: f.nome, email: f.email, telefone: f.telefone || undefined, senha: f.senha })
    if (falha) { setErro(falha); setIndo(false) }
  }

  const campo = (nome, el) => <div className={'ent-campo' + (erro?.campo === nome ? ' ruim' : '')}>{el}</div>
  const olho = <button type="button" className="ent-olho" onClick={() => setVer(!ver)} aria-label={ver ? 'Esconder senha' : 'Mostrar senha'} title={ver ? 'Esconder senha' : 'Mostrar senha'}>
    <Icon n={ver ? 'eyeoff' : 'eye'} s={17} />
  </button>

  return <div className="entrada">
    <div className="ent-caixa">
      <aside className="ent-marca">
        <Logo />
        <h1>Seu dinheiro, do salário à última corrida.</h1>
        <ul>
          {VANTAGENS.map(([ico, t, d]) => <li key={t}><span className="ent-ico"><Icon n={ico} s={18} /></span><div><b>{t}</b><small>{d}</small></div></li>)}
        </ul>
        <p className="ent-breve"><Icon n="phone" s={14} /> Em breve: falar com o Buckme pelo WhatsApp</p>
      </aside>

      <main className="ent-form">
        <Logo className="ent-logo-cel" />
        <div className="seg" role="tablist">
          <button type="button" role="tab" aria-selected={modo === 'entrar'} className={modo === 'entrar' ? 'on' : ''} onClick={() => trocar('entrar')}>Entrar</button>
          <button type="button" role="tab" aria-selected={modo === 'criar'} className={modo === 'criar' ? 'on' : ''} onClick={() => trocar('criar')}>Criar conta</button>
        </div>
        <h2>{modo === 'entrar' ? 'Que bom te ver de novo' : 'Crie sua conta grátis'}</h2>

        <form key={modo} onSubmit={enviar} noValidate>
          {modo === 'entrar' ? <>
            {campo('login', <label>E-mail ou WhatsApp
              <span className="ent-in"><Icon n="user" s={16} /><input name="login" autoComplete="username" placeholder="voce@email.com ou (85) 99999-8888" required autoFocus /></span>
            </label>)}
            {campo('senha', <label>Senha
              <span className="ent-in"><Icon n="lock" s={16} /><input name="senha" type={ver ? 'text' : 'password'} autoComplete="current-password" required />{olho}</span>
            </label>)}
          </> : <>
            {campo('nome', <label>Seu nome
              <span className="ent-in"><Icon n="user" s={16} /><input name="nome" autoComplete="name" placeholder="Como quer ser chamado" maxLength={60} required autoFocus /></span>
            </label>)}
            {campo('email', <label>E-mail
              <span className="ent-in"><Icon n="mail" s={16} /><input name="email" type="email" autoComplete="email" placeholder="voce@email.com" required /></span>
            </label>)}
            {campo('telefone', <label><span>WhatsApp <small className="mut">(opcional)</small></span>
              <span className="ent-in"><Icon n="phone" s={16} /><input name="telefone" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="(85) 99999-8888" value={tel} onChange={e => setTel(mascaraTelefone(e.target.value))} /></span>
              <small className="ent-dica">Pra usar o Buckme pelo WhatsApp quando chegar. Também serve pra entrar.</small>
            </label>)}
            {campo('senha', <label>Senha
              <span className="ent-in"><Icon n="lock" s={16} /><input name="senha" type={ver ? 'text' : 'password'} autoComplete="new-password" minLength={SENHA_MIN} placeholder={`Pelo menos ${SENHA_MIN} caracteres`} value={senha} onChange={e => setSenha(e.target.value)} required />{olho}</span>
              <Forca senha={senha} />
            </label>)}
          </>}

          {erro && <div className="ent-erro" role="alert"><Icon n="alert" s={16} />{erro.erro}</div>}
          <button className="b ent-ok" disabled={indo}>
            {indo ? (modo === 'entrar' ? 'Entrando…' : 'Criando sua conta…') : (modo === 'entrar' ? 'Entrar' : 'Criar conta')}
          </button>
        </form>

        <p className="ent-troca">
          {modo === 'entrar'
            ? <>Ainda não tem conta? <button type="button" onClick={() => trocar('criar')}>Criar agora</button></>
            : <>Já tem conta? <button type="button" onClick={() => trocar('entrar')}>Entrar</button></>}
        </p>
      </main>
    </div>
  </div>
}

/** Barrinha de força da senha (só orienta; quem barra senha fraca é o servidor). */
function Forca({ senha }) {
  if (!senha) return <small className="ent-dica">Use letras e números. Dá pra ver o que digitou no olhinho.</small>
  let n = 0
  if (senha.length >= SENHA_MIN) n++
  if (senha.length >= 12) n++
  if (/[a-zA-Z]/.test(senha) && /\d/.test(senha)) n++
  if (/[^a-zA-Z0-9]/.test(senha) || /[A-Z]/.test(senha) && /[a-z]/.test(senha)) n++
  if (problemaSenha(senha)) n = Math.min(n, 1)
  const [rotulo, cls] = [['Fraca', 'f1'], ['Fraca', 'f1'], ['Razoável', 'f2'], ['Boa', 'f3'], ['Forte', 'f4']][n]
  return <span className={'ent-forca ' + cls}><i /><i /><i /><i /><small>{senha.length < SENHA_MIN ? `Faltam ${SENHA_MIN - senha.length} caracteres` : rotulo}</small></span>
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
