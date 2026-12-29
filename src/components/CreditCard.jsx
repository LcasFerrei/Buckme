import { useState } from 'react'
import { useStore } from '../store'
import BancoLogo from './BancoLogo'
import { BANCOS, bancoDo, detectarBanco } from '../lib/bancos'
import { corCartao, faturaAtual, limiteUsado, valorFatura } from '../lib/calc'
import { dBR, diaMes, R } from '../lib/format'
import { CORES } from '../lib/constants'

export default function CreditCard({ c, onClick }) {
  const { S } = useStore()
  const { bg, dk } = corCartao(c)
  const m = faturaAtual(c, S), v = valorFatura(S, c, m), usado = c.limite ? limiteUsado(S, c) : 0
  return (
    <div className={'cc' + (dk ? ' dk' : '') + (onClick ? ' link' : '')} style={{ background: bg }} onClick={onClick}>
      <div className="top">
        <div className="cc-id"><BancoLogo b={bancoDo(c)} grande /><span>{c.nome}</span></div>
        <span className="chip" />
      </div>
      <div className="val">
        <small>Fatura atual · vence {dBR(diaMes(m, c.venc)).slice(0, 5)}</small>
        <b>{R(v)}</b>
        {c.limite > 0 && <>
          <div className="lim"><i style={{ width: `${Math.min(100, usado / c.limite * 100)}%` }} /></div>
          <small style={{ marginTop: 4 }}>Disponível {R(c.limite - usado)} de {R(c.limite)}</small>
        </>}
      </div>
      <div className="bot"><span>{c.final ? `•••• ${c.final}` : ''}</span><span>fecha dia {c.fech}</span></div>
    </div>
  )
}

/** Campos do formulário de cartão (novo ou edição). */
export function CardFields({ c = {} }) {
  const [nome, setNome] = useState(c.nome || '')
  const [banco, setBanco] = useState(c.banco || '')
  const achado = detectarBanco(nome)
  const atual = bancoDo({ nome, banco })
  return <>
    <label className="full">Nome do cartão<input name="nome" value={nome} onChange={e => setNome(e.target.value)} placeholder="ex: Santander Elite, Nubank Ultravioleta" required /></label>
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
    <div className="full"><span className="lbl">Cor do cartão</span>
      <div className="sw">{Object.entries(CORES).map(([k, p]) => (
        <label key={k}><input type="radio" name="cor" value={k} defaultChecked={(c.cor || 'roxo') === k} />
          <span style={{ background: `linear-gradient(135deg,${p[1]},${p[2]})` }} />{p[0]}</label>
      ))}</div>
    </div>
    <label>Dia da fatura<input name="venc" type="number" min="1" max="31" defaultValue={c.venc || ''} placeholder="vencimento, ex: 10" required /></label>
    <label>Dia que fecha<input name="fech" type="number" min="1" max="31" defaultValue={c.fech || ''} placeholder="opcional" /></label>
    <label>Limite<input name="limite" inputMode="decimal" defaultValue={c.limite ? String(c.limite).replace('.', ',') : ''} placeholder="opcional" /></label>
    <label>Final do cartão<input name="final" maxLength={4} inputMode="numeric" defaultValue={c.final || ''} placeholder="ex: 1234" /></label>
  </>
}
