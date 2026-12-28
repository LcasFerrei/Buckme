import { useState } from 'react'
import { useStore } from '../store'
import { useDialog } from '../components/Dialog'
import { Card, Empty, IconBtn, Mini } from '../components/ui'
import { abertosReceber, receber } from '../lib/calc'
import { dBR, hoje, mesAtual, R, soma } from '../lib/format'

/** Quem te deve o quê, somando contas divididas, compras no cartão e gastos. */
export default function Receber() {
  const { S, update, toast } = useStore()
  const dlg = useDialog()
  const [abertos, setAbertos] = useState({}) // pessoas com as próximas parcelas à mostra
  const cur = mesAtual(), h = hoje()
  const todos = abertosReceber(S), agora = todos.filter(r => r.mes <= cur), depois = todos.filter(r => r.mes > cur)
  const recebidos = S.entradas.filter(e => e.ref && e.data.slice(0, 7) === cur).sort((a, b) => b.data.localeCompare(a.data))

  const pessoas = Object.values(todos.reduce((m, r) => {
    const k = r.pessoa.toLowerCase()
    m[k] ||= { k, nome: r.pessoa, agora: [], depois: [] }
    m[k][r.mes <= cur ? 'agora' : 'depois'].push(r)
    return m
  }, {})).sort((a, b) => soma(b.agora) - soma(a.agora) || soma(b.depois) - soma(a.depois))

  const marcar = rs => { update(s => rs.forEach(r => receber(s, r))); toast('Recebido! Entrou no extrato') }
  const recebiTudo = async p => {
    if (await dlg.confirmar({ titulo: `${p.nome} pagou tudo?`, texto: `${R(soma(p.agora))} entram no extrato com a data de hoje.`, ok: 'Recebi tudo', icone: 'check' })) marcar(p.agora)
  }
  const desfazer = async e => {
    if (await dlg.confirmar({ titulo: 'Desfazer este recebimento?', texto: `${e.desc}: volta a ficar em aberto.`, ok: 'Desfazer', icone: 'alert' }))
      update(s => { s.entradas = s.entradas.filter(x => x.id !== e.id) })
  }
  const linha = r => (
    <div className="row" key={r.ref}>
      <div className="grow"><div>{r.desc}</div><small className={r.data < h ? 'atrasado' : ''}>{r.tipo === 'g' ? `gasto em ${dBR(r.data)}` : `${r.data < h ? 'venceu' : 'vence'} ${dBR(r.data)}`}{r.cartao && ` · ${r.cartao}`}</small></div>
      <b>{R(r.valor)}</b>
      <button className="s sm" onClick={() => marcar([r])}>Recebi</button>
    </div>
  )

  return <div className="split-view">
    <div className="col-side">
      <div className="grid2" style={{ marginTop: 0 }}>
        <Mini label="A receber até este mês" cls="pos">{R(soma(agora))}</Mini>
        <Mini label="Próximos meses">{R(soma(depois))}</Mini>
      </div>
      {recebidos.length > 0 && <Card title="Recebidos neste mês" icon="check">
        {recebidos.map(e => (
          <div className="row" key={e.id}>
            <div className="grow"><div>{e.desc}</div><small>{dBR(e.data)}</small></div>
            <b className="pos">{R(e.valor)}</b><IconBtn n="x" title="Desfazer" onClick={() => desfazer(e)} />
          </div>
        ))}
      </Card>}
    </div>
    <div className="col-main">
      {pessoas.length === 0 && <Card><Empty>Ninguém te deve nada. Pra dividir, marque “Dividir com alguém” ao lançar uma conta, compra ou gasto, ou toque no ícone de pessoas de algo já lançado.</Empty></Card>}
      {pessoas.map(p => (
        <Card key={p.k}>
          <div className="card-head">
            <div><h2 style={{ margin: 0 }}>{p.nome}</h2>{p.agora.length > 0 && <small className="mut">te deve <b className="pos">{R(soma(p.agora))}</b> até este mês</small>}</div>
            {p.agora.length > 1 && <button className="s sm" onClick={() => recebiTudo(p)}>Recebi tudo</button>}
          </div>
          {p.agora.map(linha)}
          {abertos[p.k] && p.depois.map(linha)}
          {p.depois.length > 0 && <button className="ocultas" onClick={() => setAbertos({ ...abertos, [p.k]: !abertos[p.k] })}>
            {abertos[p.k] ? 'Ocultar próximos meses' : `+ ${R(soma(p.depois))} nos próximos meses`}</button>}
        </Card>
      ))}
      <small className="mut">Conta fixa aparece aqui mês a mês. Quando alguém paga, o valor entra como reembolso no extrato.</small>
    </div>
  </div>
}
