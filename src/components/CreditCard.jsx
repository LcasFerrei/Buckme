import { useStore } from '../store'
import BancoLogo from './BancoLogo'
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
export function CardFields({ c = {}, nome, setNome, banco, setBanco }) {
  const achado = detectarBanco(nome)
  const atual = bancoDo({ nome, banco })
  return <>
    <label className="full">Nome do cartão<input name="nome" value={nome} onChange={e => setNome(e.target.value)} placeholder="ex: Santander Elite, Nubank Croma" required /></label>
    <div className="full bk-campo">
      <label>Banco
        <select name="banco" value={banco} onChange={e => setBanco(e.target.value)}>
          <option value="">{achado ? `Pelo nome: ${achado.nome}` : 'Reconhecer pelo nome'}</option>
          {BANCOS.map(b => <option key={b.id} value={b.id}>{b.nome}</option>)}
          <option value="nenhum">Sem logo</option>
        </select>
      </label>
      <div className="bk-prev">{atual ? <BancoLogo key={atual.id} b={atual} grande /> : <small className="mut">sem logo</small>}</div>
    </div>
    <label className="full">Bandeira
      <select name="bandeira" defaultValue={c.bandeira || ''}>
        <option value="">Automática</option>
        {Object.entries(BANDEIRAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        <option value="nenhuma">Não mostrar</option>
      </select>
    </label>
    <label>Dia da fatura<input name="venc" type="number" min="1" max="31" defaultValue={c.venc || ''} placeholder="vencimento, ex: 10" required /></label>
    <label>Dia que fecha<input name="fech" type="number" min="1" max="31" defaultValue={c.fech || ''} placeholder="opcional" /></label>
    <label>Limite<input name="limite" inputMode="decimal" defaultValue={c.limite ? String(c.limite).replace('.', ',') : ''} placeholder="opcional" /></label>
    <label>Final do cartão<input name="final" maxLength={4} inputMode="numeric" defaultValue={c.final || ''} placeholder="ex: 1234" /></label>
  </>
}

const amostra = (de, ate) => ({ background: `linear-gradient(135deg,${de},${ate})` })

/** Escolha da cor: primeiro as do banco (com as variações de cada cartão), depois as genéricas. */
export function CorPicker({ b, cor, setCor }) {
  const doBanco = b ? CORES_BANCO[b.id] || [] : []
  const Op = ({ v, nome, st }) => (
    <label className={'cor-op' + (cor === v ? ' on' : '')} title={nome}>
      <input type="radio" name="cor" value={v} checked={cor === v} onChange={() => setCor(v)} />
      <span style={st} /><small>{nome}</small>
    </label>
  )
  return <div className="cor-picker">
    {doBanco.length > 0 && <>
      <span className="lbl">Cartões {b.nome}</span>
      <div className="cor-grid">{doBanco.map(x => <Op key={x.id} v={`${b.id}:${x.id}`} nome={x.nome} st={amostra(x.de, x.ate)} />)}</div>
    </>}
    <span className="lbl">{doBanco.length ? 'Outras cores' : 'Cor do cartão'}</span>
    <div className="cor-grid">{Object.entries(CORES).map(([k, p]) => <Op key={k} v={k} nome={p[0]} st={amostra(p[1], p[2])} />)}</div>
  </div>
}
