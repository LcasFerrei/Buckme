import { useState } from 'react'
import { useStore } from '../store'
import { useDialog } from '../components/Dialog'
import Icon from '../components/Icon'
import { useSheet } from '../components/Sheet'
import { Card, Empty, IconBtn, Mini, MonthNav } from '../components/ui'
import { mesEnt, notaReceber, recebiveis } from '../lib/calc'
import { TIPO_ENT } from '../lib/constants'
import { addM, dBR, mesAtual, nomeMes, R, soma } from '../lib/format'

/** Entradas e gastos do dia a dia, mês a mês. */
export default function Extrato() {
  const { S, update } = useStore()
  const dlg = useDialog()
  const { open } = useSheet()
  const [mes, setMes] = useState(mesAtual)

  const ent = S.entradas.filter(x => mesEnt(x) === mes)
  const gas = S.gastos.filter(x => x.data.slice(0, 7) === mes)
  const lista = [...ent.map(x => ({ ...x, c: 'entradas' })), ...gas.map(x => ({ ...x, c: 'gastos' }))]
    .sort((a, b) => b.data.localeCompare(a.data))
  const recs = recebiveis(S, mes)
  const mudarMes = async x => {
    const m0 = x.data.slice(0, 7)
    const m = await dlg.escolher({ titulo: 'Usar pra pagar as contas de qual mês?', texto: x.desc, opcoes: [m0, addM(m0, 1)].map(v => ({ v, label: nomeMes(v), desc: v === m0 ? 'mês em que entrou' : 'ex.: salário que cai no dia 30' })) })
    if (m) update(s => { const e = s.entradas.find(y => y.id === x.id); if (m === m0) delete e.mes; else e.mes = m })
  }
  const del = async (c, id) => {
    if (await dlg.confirmar({ titulo: c === 'entradas' ? 'Excluir esta entrada?' : 'Excluir este gasto?', ok: 'Excluir', perigo: true, icone: 'trash' }))
      update(s => { s[c] = s[c].filter(x => x.id !== id) })
  }

  return <>
    <MonthNav mes={mes} setMes={setMes} />
    <div className="split-view">
    <div className="col-side">
    <div className="grid2" style={{ marginTop: 0 }}>
      <Mini label="Entradas" cls="pos">{R(soma(ent))}</Mini>
      <Mini label="Gastos do dia a dia" cls="neg">{R(soma(gas))}</Mini>
    </div>
    <div className="acts">
      <button className="act" onClick={() => open('entrada')}><span className="dot in"><Icon n="up" s={16} /></span>Entrada</button>
      <button className="act" onClick={() => open('gasto')}><span className="dot out"><Icon n="down" s={16} /></span>Gasto</button>
    </div>
    </div>
    <div className="col-main">
    <Card title="Movimentações">
      {lista.length ? lista.map(x => (
        <div className="row" key={x.id}>
          <span className={'dot ' + (x.c === 'entradas' ? 'in' : 'out')}><Icon n={x.c === 'entradas' ? 'up' : 'down'} s={14} /></span>
          <div className="grow"><div>{x.desc}</div><small>{dBR(x.data)} · {x.c === 'entradas' ? TIPO_ENT[x.tipo] : x.cat}{x.mes && ` · pras contas de ${nomeMes(x.mes).split(' ')[0].toLowerCase()}`}</small>{x.div && <small className="nota">{notaReceber(recs.filter(r => r.conta === 'g' + x.id))}</small>}</div>
          <b className={x.c === 'entradas' ? 'pos' : 'neg'}>{x.c === 'entradas' ? '+' : '−'} {R(x.valor)}</b>
          {x.c === 'gastos' && !x.uberId && <IconBtn n="users" title="Dividir com alguém" onClick={() => open('dividir', { col: 'gastos', ids: [x.id], desc: x.desc, valor: x.valor, div: x.div })} />}
          {x.c === 'entradas' && !x.uberId && <IconBtn n="calendar" title="Usar nas contas de outro mês" onClick={() => mudarMes(x)} />}
          {x.uberId ? <span className="tag">Uber</span> : <IconBtn n="x" title="Excluir" onClick={() => del(x.c, x.id)} />}
        </div>
      )) : <Empty>Nada lançado neste mês</Empty>}
    </Card>
    </div>
    </div>
  </>
}
