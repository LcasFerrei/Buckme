import { useStore } from '../store'
import { useState } from 'react'
import BancoLogo from './BancoLogo'
import Icon from './Icon'
import { BANCOS, BANDEIRAS, bancoDo, bandeiraDo, COM_LOGO, CORES_BANCO, detectarBanco, LOGO_COM_FUNDO, linhaDo } from '../lib/bancos'
import { corCartao, faturaAtual, limiteUsado, valorFatura } from '../lib/calc'
import { dBR, diaMes, R } from '../lib/format'
import { CORES } from '../lib/constants'

/** Chip de contato, prateado. */
const Chip = () => (
  <svg className="cc-chip" viewBox="0 0 50 38" aria-hidden="true">
    <defs><linearGradient id="chipg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f4f4f4" /><stop offset=".5" stopColor="#bdbdbd" /><stop offset="1" stopColor="#e6e6e6" /></linearGradient></defs>
    <rect x=".5" y=".5" width="49" height="37" rx="7" fill="url(#chipg)" stroke="rgba(0,0,0,.25)" />
    <path d="M17 .5v11.5H.5M33 .5v11.5h16.5M17 37.5V26H.5M33 37.5V26h16.5M17 12h16v14H17z" fill="none" stroke="rgba(0,0,0,.28)" strokeWidth="1.2" />
  </svg>
)

/** Símbolo de pagamento por aproximação. */
const Aprox = () => (
  <svg className="cc-aprox" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
    <path d="M6.5 8.5a5 5 0 0 1 0 7M10 6a9 9 0 0 1 0 12M13.5 3.5a13 13 0 0 1 0 17" />
  </svg>
)

/** Bandeira desenhada (formas simples; não usa arquivo). */
function Bandeira({ id }) {
  if (id === 'mastercard') return <span className="cc-band mc"><i /><i /></span>
  if (id === 'visa') return <span className="cc-band visa">VISA</span>
  if (id === 'elo') return <span className="cc-band elo">elo</span>
  if (id === 'amex') return <span className="cc-band amex">AMEX</span>
  if (id === 'hipercard') return <span className="cc-band hiper">Hipercard</span>
  return null
}

/** Frente do cartão, o mais perto do real; a fatura aparece no lugar do nome impresso. */
export default function CreditCard({ c, onClick, grande }) {
  const { S } = useStore()
  const { bg, dk, tex, tx } = corCartao(c)
  const b = bancoDo(c), band = bandeiraDo(c), linha = b ? linhaDo(c) : ''
  const m = faturaAtual(c, S), v = valorFatura(S, c, m), usado = c.limite ? limiteUsado(S, c) : 0
  const logoBranco = !dk && b && COM_LOGO.has(b.id) && !LOGO_COM_FUNDO.has(b.id)
  return (
    <div className={'cc-box' + (onClick ? ' link' : '') + (grande ? ' grande' : '')} onClick={onClick}>
      <div className={'cc real' + (tex ? ' t-' + tex : '') + (dk ? ' dk' : '') + (tx ? ' com-tx' : '')} style={{ background: bg, '--cc-tx': tx || undefined }}>
        <div className="cc-l1">
          {b ? <span className={'cc-logo' + (logoBranco ? ' branco' : '')}><BancoLogo b={b} solto /></span> : <span className="cc-nome">{c.nome}</span>}
          {band && <Bandeira id={band} />}
        </div>
        <div className="cc-l2"><Chip />{linha && <span className="cc-linha">{linha}</span>}<Aprox /></div>
        <div className="cc-l3">
          <div className="cc-fat">
            <small>Fatura atual · vence {dBR(diaMes(m, c.venc)).slice(0, 5)}</small>
            <b>{R(v)}</b>
          </div>
          <div className="cc-dir">
            {c.limite > 0 && <small>Disp. {R(Math.max(0, c.limite - usado))}</small>}
            <span className="cc-fim">{c.final ? `•••• ${c.final}` : `fecha dia ${c.fech}`}</span>
          </div>
        </div>
        {c.limite > 0 && <div className="cc-limbar"><i style={{ width: `${Math.min(100, usado / c.limite * 100)}%` }} /></div>}
      </div>
    </div>
  )
}

/** Campos do formulário de cartão (novo ou edição). Nome e banco vêm de fora (o form guarda o estado). */
export function CardFields({ c = {}, nome, setNome, banco, setBanco, bandeira, setBandeira }) {
  return <>
    <label className="full">Nome do cartão<input name="nome" value={nome} onChange={e => setNome(e.target.value)} placeholder="ex: Santander Elite, Nubank Croma" required /></label>
    <BancoSelect nome={nome} banco={banco} setBanco={setBanco} />
    <BandeiraSelect bandeira={bandeira} setBandeira={setBandeira} />
    <label>Dia da fatura<input name="venc" type="number" min="1" max="31" defaultValue={c.venc || ''} placeholder="vencimento, ex: 10" required /></label>
    <label>Dia que fecha<input name="fech" type="number" min="1" max="31" defaultValue={c.fech || ''} placeholder="opcional" /></label>
    <label>Limite<input name="limite" inputMode="decimal" defaultValue={c.limite ? String(c.limite).replace('.', ',') : ''} placeholder="opcional" /></label>
    <label>Final do cartão<input name="final" maxLength={4} inputMode="numeric" defaultValue={c.final || ''} placeholder="ex: 1234" /></label>
  </>
}

/** Bandeira em lista própria (mesmo estilo da de bancos), com o desenho de cada uma. */
function BandeiraSelect({ bandeira, setBandeira }) {
  const [aberto, setAberto] = useState(false)
  const ops = [['', 'Automática (pelo nome)'], ...Object.entries(BANDEIRAS), ['nenhuma', 'Não mostrar']]
  const Amostra = ({ id }) => <span className="bsel-band">{BANDEIRAS[id] ? <Bandeira id={id} /> : null}</span>
  const atual = ops.find(o => o[0] === (bandeira || '')) || ops[0]
  return <div className="full bsel">
    <span className="lbl">Bandeira</span>
    <input type="hidden" name="bandeira" value={bandeira || ''} />
    <button type="button" className={'bsel-btn' + (aberto ? ' on' : '')} onClick={() => setAberto(!aberto)} aria-expanded={aberto}
      onKeyDown={e => { if (e.key === 'Escape' && aberto) { e.stopPropagation(); setAberto(false) } }}>
      <Amostra id={atual[0]} /><span className="bsel-txt">{atual[1]}</span><Icon n="chevDown" s={18} />
    </button>
    {aberto && <div className="bsel-painel"><div className="bsel-lista">
      {ops.map(([k, v]) => <button type="button" key={k} className={'bsel-op' + ((bandeira || '') === k ? ' on' : '')} onClick={() => { setBandeira(k); setAberto(false) }}>
        <Amostra id={k} /><span>{v}</span></button>)}
    </div></div>}
  </div>
}

/** Lista de bancos que abre dentro da janela (o <select> do navegador vazava pra fora). */
function BancoSelect({ nome, banco, setBanco }) {
  const [aberto, setAberto] = useState(false)
  const [busca, setBusca] = useState('')
  const achado = detectarBanco(nome), atual = bancoDo({ nome, banco })
  const rotulo = banco === 'nenhum' ? 'Sem logo' : banco ? atual?.nome : achado ? `Pelo nome: ${achado.nome}` : 'Reconhecer pelo nome'
  const lista = BANCOS.filter(b => !busca || b.nome.toLowerCase().includes(busca.toLowerCase()))
  const escolher = v => { setBanco(v); setAberto(false); setBusca('') }
  return <div className="full bsel">
    <span className="lbl">Banco</span>
    <input type="hidden" name="banco" value={banco} />
    <button type="button" className={'bsel-btn' + (aberto ? ' on' : '')} onClick={() => setAberto(!aberto)} aria-expanded={aberto}>
      {atual ? <BancoLogo b={atual} /> : <span className="bsel-vazio" />}
      <span className="bsel-txt">{rotulo}</span>
      <Icon n="chevDown" s={18} />
    </button>
    {aberto && <div className="bsel-painel">
      <input className="bsel-busca" placeholder="Buscar banco…" value={busca} onChange={e => setBusca(e.target.value)} autoFocus
        onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); setAberto(false) } if (e.key === 'Enter') { e.preventDefault(); lista[0] && escolher(lista[0].id) } }} />
      <div className="bsel-lista">
        {!busca && <button type="button" className={'bsel-op' + (!banco ? ' on' : '')} onClick={() => escolher('')}>
          <span className="bsel-vazio" /><span>{achado ? `Pelo nome (${achado.nome})` : 'Reconhecer pelo nome'}</span></button>}
        {lista.map(b => <button type="button" key={b.id} className={'bsel-op' + (banco === b.id ? ' on' : '')} onClick={() => escolher(b.id)}>
          <BancoLogo b={b} /><span>{b.nome}</span></button>)}
        {!busca && <button type="button" className={'bsel-op' + (banco === 'nenhum' ? ' on' : '')} onClick={() => escolher('nenhum')}>
          <span className="bsel-vazio" /><span>Sem logo</span></button>}
        {lista.length === 0 && <small className="mut bsel-nada">Nenhum banco com esse nome. Deixe em "Reconhecer pelo nome" que o cartão mostra o nome escrito.</small>}
      </div>
    </div>}
  </div>
}

const amostra = (de, ate) => ({ background: `linear-gradient(135deg,${de},${ate})` })

const POR_PAG = 15 // 5 colunas x 3 linhas

/** Grade de cores em páginas de 15, com setas pra ver as próximas. */
function CorPaginas({ itens, cor }) {
  const total = Math.ceil(itens.length / POR_PAG)
  const daCor = Math.max(0, itens.findIndex(x => x.v === cor))
  const [pag, setPag] = useState(Math.floor(daCor / POR_PAG))
  const p = Math.min(pag, total - 1)
  return <div className="cor-pags">
    <div className="cor-grid">{itens.slice(p * POR_PAG, (p + 1) * POR_PAG).map(x => x.el)}
      {total > 1 && p === total - 1 && Array.from({ length: total * POR_PAG - itens.length }, (_, i) => <span key={'v' + i} className="cor-op vaga" aria-hidden="true"><span /><small>&nbsp;</small></span>)}</div>
    {total > 1 && <div className="cor-nav">
      <button type="button" className="cor-seta" disabled={p === 0} onClick={() => setPag(p - 1)} aria-label="Cores anteriores"><Icon n="chevDown" s={18} /></button>
      <span className="cor-pontos">{Array.from({ length: total }, (_, i) => <button type="button" key={i} className={i === p ? 'on' : ''} onClick={() => setPag(i)} aria-label={'Página ' + (i + 1)} />)}</span>
      <button type="button" className="cor-seta prox" disabled={p === total - 1} onClick={() => setPag(p + 1)} aria-label="Mais cores"><Icon n="chevDown" s={18} /></button>
    </div>}
  </div>
}

/** Escolha da cor: primeiro as do banco (com as variações de cada cartão), depois as genéricas. */
export function CorPicker({ b, cor, setCor }) {
  const doBanco = b ? CORES_BANCO[b.id] || [] : []
  const Op = ({ v, nome, st }) => (
    <label className={'cor-op' + (cor === v ? ' on' : '')} title={nome}>
      <input type="radio" value={v} checked={cor === v} onChange={() => setCor(v)} />
      <span style={st} /><small>{nome}</small>
    </label>
  )
  const op = (v, nome, st) => ({ v, el: <Op key={v} v={v} nome={nome} st={st} /> })
  const outras = [
    ...Object.entries(CORES).map(([k, p]) => op(k, p[0], amostra(p[1], p[2]))),
    { v: cor?.startsWith('#') ? cor : '#', el: <label key="#livre" className={'cor-op livre' + (cor?.startsWith('#') ? ' on' : '')} title="Escolher qualquer cor">
      <input type="color" value={cor?.startsWith('#') ? cor : '#8b3dff'} onChange={e => setCor(e.target.value)} />
      <span style={cor?.startsWith('#') ? amostra(cor, cor) : undefined}><Icon n="plus" s={16} /></span><small>Personalizada</small>
    </label> },
  ]
  return <div className="cor-picker">
    <input type="hidden" name="cor" value={cor} />
    {doBanco.length > 0 && <>
      <span className="lbl">Cartões {b.nome}</span>
      <CorPaginas key={b.id} cor={cor} itens={doBanco.map(x => op(`${b.id}:${x.id}`, x.nome, amostra(x.de, x.ate)))} />
    </>}
    <span className="lbl">{doBanco.length ? 'Outras cores' : 'Cor do cartão'}</span>
    <CorPaginas cor={cor} itens={outras} />
  </div>
}
