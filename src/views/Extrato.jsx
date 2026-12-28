import { useState } from 'react'
import { useStore } from '../store'
import { useDialog } from '../components/Dialog'
import Icon from '../components/Icon'
import { useSheet } from '../components/Sheet'
import { Card, Empty, IconBtn, Mini, MonthNav, Seg } from '../components/ui'
import { corCartao, fatura1, guardadoNoMes, mesEnt, mexeNoSaldo, notaReceber, recebiveis } from '../lib/calc'
import { TIPO_ENT } from '../lib/constants'
import { br, dBR, mesAtual, nomeMes, num, R, soma } from '../lib/format'

const VAZIO = { tudo: 'Nada lançado neste mês', entradas: 'Nenhuma entrada neste mês', gastos: 'Nenhum gasto neste mês', movs: 'Nada guardado nas metas neste mês' }

/** Entradas, gastos do dia a dia, compras no cartão (na data da compra) e o que foi pras metas, mês a mês. */
export default function Extrato() {
  const { S, update, toast } = useStore()
  const dlg = useDialog()
  const { open } = useSheet()
  const [mes, setMes] = useState(mesAtual), [ver, setVer] = useState('tudo')

  const ent = S.entradas.filter(x => mesEnt(x) === mes)
  const gas = S.gastos.filter(x => x.data.slice(0, 7) === mes)
  const mov = S.movs.filter(x => x.data.slice(0, 7) === mes), guardado = guardadoNoMes(S, mes)
  // `deFatura` é resto de fatura que passou pra outra, não uma compra nova
  const comp = S.compras.filter(x => !x.deFatura && x.data.slice(0, 7) === mes).reverse()
  const lista = [...ent.map(x => ({ ...x, c: 'entradas' })), ...gas.map(x => ({ ...x, c: 'gastos' })), ...comp.map(x => ({ ...x, c: 'compras' })), ...mov.map(x => ({ ...x, c: 'movs' }))]
    .filter(x => ver === 'tudo' || x.c === ver || (ver === 'gastos' && x.c === 'compras'))
    .sort((a, b) => b.data.localeCompare(a.data))
  const recs = recebiveis(S, mes)
  const editar = x => open({ entradas: 'entrada', gastos: 'gasto', compras: 'compra' }[x.c], { x: S[x.c].find(y => y.id === x.id) })
  const editarMov = async x => {
    const guardou = x.valor > 0, metas = S.caixinhas.filter(c => c.tipo !== 'caixa')
    const r = await dlg.form({
      titulo: guardou ? 'Editar o que guardou' : 'Editar a retirada', campos: [
        { name: 'valor', label: 'Valor', valor: br(Math.abs(x.valor).toFixed(2)), tipo: 'money', meia: true },
        { name: 'data', label: 'Data', valor: x.data, tipo: 'date', meia: true },
        { name: 'desc', label: 'Descrição', valor: x.desc },
        ...(metas.some(c => c.id === x.cx) ? [{ name: 'cx', label: 'Meta', valor: x.cx, opcoes: metas.map(c => [c.id, c.nome]) }] : []),
        { name: 'saldo', label: guardou ? 'De onde veio' : 'Pra onde foi', valor: x.fora ? 'nao' : 'sim', opcoes: guardou
          ? [['sim', 'Do saldo do mês'], ['nao', 'Já estava guardado (não desconta do saldo)']]
          : [['sim', 'Voltou pro saldo do mês'], ['nao', 'Já gastei (não volta pro saldo)']] },
      ],
    })
    if (!r) return
    const v = num(r.valor)
    if (!(v > 0)) return toast('Informe o valor')
    update(s => {
      const m = s.movs.find(y => y.id === x.id)
      Object.assign(m, { valor: guardou ? v : -v, data: r.data || x.data, desc: r.desc || x.desc, cx: r.cx || x.cx })
      if (r.saldo === 'nao') m.fora = true; else delete m.fora
    })
    toast('Movimento atualizado')
  }
  const del = async (c, id) => {
    const deMeta = c === 'movs' && { texto: 'O saldo da meta e o saldo do mês são recalculados.' }, compra = c === 'compras' && { texto: 'Ela sai da fatura do cartão, com todas as parcelas.' }
    if (await dlg.confirmar({ titulo: deMeta ? 'Excluir este movimento da meta?' : compra ? 'Excluir esta compra?' : c === 'entradas' ? 'Excluir esta entrada?' : 'Excluir este gasto?', ...deMeta, ...compra, ok: 'Excluir', perigo: true, icone: 'trash' }))
      update(s => { s[c] = s[c].filter(x => x.id !== id) })
  }

  return <>
    <MonthNav mes={mes} setMes={setMes} />
    <div className="split-view">
    <div className="col-side">
    <div className="grid2" style={{ marginTop: 0 }}>
      <Mini label="Entradas" cls="pos">{R(soma(ent))}</Mini>
      <Mini label="Gastos do dia a dia" cls="neg">{R(soma(gas))}</Mini>
      {comp.length > 0 && <div className="full-col"><Mini label="Lançado no cartão · sai do saldo quando pagar a fatura" cls="warn">{R(soma(comp))}</Mini></div>}
      {Math.abs(guardado) > .004 && <div className="full-col"><Mini label={guardado > 0 ? 'Foi pras metas' : 'Voltou das metas'} cls="meta-cor">{R(Math.abs(guardado))}</Mini></div>}
    </div>
    <div className="acts">
      <button className="act" onClick={() => open('entrada')}><span className="dot in"><Icon n="up" s={16} /></span>Entrada</button>
      <button className="act" onClick={() => open('gasto')}><span className="dot out"><Icon n="down" s={16} /></span>Gasto</button>
    </div>
    </div>
    <div className="col-main">
    <Seg value={ver} onChange={setVer} options={[['tudo', 'Tudo'], ['entradas', 'Entradas'], ['gastos', 'Gastos'], ['movs', 'Metas']]} />
    <Card title="Movimentações">
      {lista.length ? lista.map(x => x.c === 'compras' ? <LinhaCompra key={x.id} x={x} cartao={S.cartoes.find(c => c.id === x.cartao)} onEdit={() => editar(x)} onDel={() => del('compras', x.id)} /> : x.c === 'movs' ? <LinhaMeta key={x.id} x={x} meta={S.caixinhas.find(c => c.id === x.cx)?.nome || x.nome || 'meta excluída'} onEdit={() => editarMov(x)} onDel={() => del('movs', x.id)} /> : (
        <div className="row" key={x.id}>
          <span className={'dot ' + (x.c === 'entradas' ? 'in' : 'out')}><Icon n={x.c === 'entradas' ? 'up' : 'down'} s={14} /></span>
          <div className="grow"><div>{x.desc}</div><small>{dBR(x.data)} · {x.c === 'entradas' ? TIPO_ENT[x.tipo] : x.cat}{x.mes && ` · pras contas de ${nomeMes(x.mes).split(' ')[0].toLowerCase()}`}</small>{x.div && <small className="nota">{notaReceber(recs.filter(r => r.conta === 'g' + x.id))}</small>}</div>
          <b className={x.c === 'entradas' ? 'pos' : 'neg'}>{x.c === 'entradas' ? '+' : '−'} {R(x.valor)}</b>
          {x.c === 'gastos' && !x.uberId && <IconBtn n="users" title="Dividir com alguém" onClick={() => open('dividir', { col: 'gastos', ids: [x.id], desc: x.desc, valor: x.valor, div: x.div })} />}
          {!x.uberId && <IconBtn n="edit" title="Editar" onClick={() => editar(x)} />}
          {x.uberId ? <span className="tag">Uber</span> : <IconBtn n="x" title="Excluir" onClick={() => del(x.c, x.id)} />}
        </div>
      )) : <Empty>{VAZIO[ver]}</Empty>}
    </Card>
    </div>
    </div>
  </>
}

/** Compra no cartão. Sem sinal: só mexe no saldo quando a fatura é paga. */
function LinhaCompra({ x, cartao, onEdit, onDel }) {
  return (
    <div className="row mov-cartao">
      <span className="dot cartao"><Icon n="card" s={14} /></span>
      <div className="grow"><div>{x.desc}</div>
        <small>{dBR(x.data)} · {x.cat}</small>
        <small className="qual"><i style={{ background: corCartao(cartao).bg }} />{cartao.nome} · fatura de {nomeMes(fatura1(cartao, x)).split(' ')[0].toLowerCase()}{x.parcelas > 1 && ` · ${x.parcelas}x de ${R(x.valor / x.parcelas)}`}</small></div>
      <b className="warn">{R(x.valor)}</b>
      <IconBtn n="edit" title="Editar" onClick={onEdit} /><IconBtn n="x" title="Excluir" onClick={onDel} />
    </div>
  )
}

/** Dinheiro guardado numa meta ou retirado dela. O sinal é o efeito no saldo do mês; sem sinal, não mexeu nele. */
function LinhaMeta({ x, meta, onEdit, onDel }) {
  const entrou = x.valor > 0, mexe = mexeNoSaldo(x)
  return (
    <div className="row mov-meta">
      <span className="dot meta"><Icon n="target" s={14} /></span>
      <div className="grow"><div>{x.desc}</div><small>{dBR(x.data)} · {entrou ? 'guardado em' : 'retirado de'} {meta}{!mexe && ' · não mexeu no saldo'}</small></div>
      <b className="meta-cor">{mexe && (entrou ? '− ' : '+ ')}{R(Math.abs(x.valor))}</b>
      {x.uberId ? <span className="tag">Uber</span> : <><IconBtn n="edit" title="Editar" onClick={onEdit} /><IconBtn n="x" title="Excluir" onClick={onDel} /></>}
    </div>
  )
}
