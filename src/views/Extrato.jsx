import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { useDialog } from '../components/Dialog'
import Icon from '../components/Icon'
import { useSheet } from '../components/Sheet'
import { Card, Empty, IconBtn, Mini, MonthNav, Seg } from '../components/ui'
import { corCartao, fatura1, guardadoNoMes, mexeNoSaldo, notaReceber, recebiveis } from '../lib/calc'
import { TIPO_ENT } from '../lib/constants'
import { addM, br, dBR, mesAtual, nomeMes, num, R, soma } from '../lib/format'

// busca sem acento e sem diferença de maiúscula
const norm = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const PERIODOS = [['mes', 'Mês'], ['ano', 'Ano'], ['tudo', 'Tudo']]

const VAZIO = { tudo: 'Nada lançado neste mês', entradas: 'Nenhuma entrada neste mês', gastos: 'Nenhum gasto neste mês', movs: 'Nada guardado nas metas neste mês' }

/** Entradas, gastos do dia a dia, compras no cartão (na data da compra) e o que foi pras metas, mês a mês. */
export default function Extrato() {
  const { S, update, toast } = useStore()
  const dlg = useDialog()
  const { open } = useSheet()
  const [mes, setMes] = useState(mesAtual), [ver, setVer] = useState('tudo')
  const [busca, setBusca] = useState(''), [periodo, setPeriodo] = useState('mes'), [cat, setCat] = useState(''), [onde, setOnde] = useState('')
  const filtrando = !!(busca.trim() || cat || onde || periodo !== 'mes')
  const limpar = () => { setBusca(''); setCat(''); setOnde(''); setPeriodo('mes') }

  // período: o mês escolhido, o ano dele ou tudo
  const ano = mes.slice(0, 4)
  const noPeriodo = m => periodo === 'tudo' || (periodo === 'ano' ? m.slice(0, 4) === ano : m === mes)
  // extrato: cada entrada no mês em que o dinheiro entrou de fato (a marcação "pras contas de" aparece na linha)
  const ent = S.entradas.filter(x => noPeriodo(x.data.slice(0, 7)))
  const gas = S.gastos.filter(x => noPeriodo(x.data.slice(0, 7)))
  const mov = S.movs.filter(x => noPeriodo(x.data.slice(0, 7))), guardado = periodo === 'mes' ? guardadoNoMes(S, mes) : -soma(mov.filter(mexeNoSaldo))
  // `deFatura` é resto de fatura que passou pra outra, não uma compra nova
  const comp = S.compras.filter(x => !x.deFatura && noPeriodo(x.data.slice(0, 7))).reverse()

  const cats = useMemo(() => [...new Set([...S.gastos, ...S.compras].map(x => x.cat).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [S.gastos, S.compras])
  const termo = norm(busca.trim()), valorBusca = num(busca)
  const nomeCartao = id => S.cartoes.find(c => c.id === id)?.nome || ''
  const nomeMeta = id => S.caixinhas.find(c => c.id === id)?.nome || ''
  const bate = x => {
    if (!termo) return true
    const txt = norm([x.desc, x.cat, x.c === 'entradas' && TIPO_ENT[x.tipo], x.c === 'compras' && nomeCartao(x.cartao), x.c === 'movs' && (nomeMeta(x.cx) || x.nome), dBR(x.data)].filter(Boolean).join(' '))
    return termo.split(/\s+/).every(p => txt.includes(p)) || (valorBusca > 0 && Math.abs(Math.abs(x.valor) - valorBusca) < .005)
  }
  const lista = [...ent.map(x => ({ ...x, c: 'entradas' })), ...gas.map(x => ({ ...x, c: 'gastos' })), ...comp.map(x => ({ ...x, c: 'compras' })), ...mov.map(x => ({ ...x, c: 'movs' }))]
    .filter(x => ver === 'tudo' || x.c === ver || (ver === 'gastos' && x.c === 'compras'))
    .filter(x => !cat || ((x.c === 'gastos' || x.c === 'compras') && x.cat === cat))
    .filter(x => !onde || (onde === 'pix' ? x.c === 'gastos' && x.forma !== 'especie' : onde === 'especie' ? x.forma === 'especie' : x.c === 'compras' && x.cartao === onde))
    .filter(bate)
    .sort((a, b) => b.data.localeCompare(a.data))
  const [limite, setLimite] = useState(150)
  const visiveis = lista.slice(0, limite)
  const totEnt = soma(lista.filter(x => x.c === 'entradas')), totSai = soma(lista.filter(x => x.c === 'gastos' || x.c === 'compras'))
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
    {periodo === 'mes' ? <MonthNav mes={mes} setMes={setMes} />
      : periodo === 'ano' ? <div className="mnav">
        <button className="x" onClick={() => setMes(addM(mes, -12))} aria-label="Ano anterior"><Icon n="left" s={20} /></button>
        <b>Ano de {ano}</b>
        <button className="x" onClick={() => setMes(addM(mes, 12))} aria-label="Próximo ano"><Icon n="right" s={20} /></button>
      </div> : <div className="mnav"><b>Todo o período</b></div>}
    <div className="split-view">
    <div className="col-side">
    <div className="grid2" style={{ marginTop: 0 }}>
      <Mini label={periodo === 'mes' ? 'Entradas' : `Entradas · ${periodo === 'ano' ? ano : 'tudo'}`} cls="pos">{R(soma(ent))}</Mini>
      <Mini label={periodo === 'mes' ? 'Gastos do dia a dia' : `Gastos · ${periodo === 'ano' ? ano : 'tudo'}`} cls="neg">{R(soma(gas))}</Mini>
      {comp.length > 0 && <div className="full-col"><Mini label="Lançado no cartão · sai do saldo quando pagar a fatura" cls="warn">{R(soma(comp))}</Mini></div>}
      {Math.abs(guardado) > .004 && <div className="full-col"><Mini label={guardado > 0 ? 'Foi pras metas' : 'Voltou das metas'} cls="meta-cor">{R(Math.abs(guardado))}</Mini></div>}
    </div>
    <div className="acts">
      <button className="act" onClick={() => open('entrada')}><span className="dot in"><Icon n="up" s={16} /></span>Entrada</button>
      <button className="act" onClick={() => open('gasto')}><span className="dot out"><Icon n="down" s={16} /></span>Gasto</button>
    </div>
    </div>
    <div className="col-main">
    <div className="ext-filtros">
      <label className="ext-busca"><Icon n="search" s={17} />
        <input value={busca} onChange={e => { setBusca(e.target.value); setLimite(150) }} placeholder="Buscar: ifood, mercado, 45,90, Nubank…" aria-label="Buscar no extrato" />
        {busca && <button className="x" onClick={() => setBusca('')} aria-label="Limpar busca"><Icon n="x" s={15} /></button>}
      </label>
      <div className="ext-sel">
        <div className="seg ext-per">{PERIODOS.map(([v, l]) => <button key={v} className={periodo === v ? 'on' : ''} onClick={() => setPeriodo(v)}>{l}</button>)}</div>
        <select value={cat} onChange={e => setCat(e.target.value)} aria-label="Categoria" className={cat ? 'on' : ''}>
          <option value="">Todas as categorias</option>{cats.map(c => <option key={c}>{c}</option>)}
        </select>
        <select value={onde} onChange={e => setOnde(e.target.value)} aria-label="Pago com" className={onde ? 'on' : ''}>
          <option value="">Pix, espécie e cartões</option><option value="pix">Só Pix / débito</option><option value="especie">Só dinheiro em espécie</option>
          {S.cartoes.map(c => <option key={c.id} value={c.id}>Cartão {c.nome}</option>)}
        </select>
      </div>
    </div>
    <Seg value={ver} onChange={setVer} options={[['tudo', 'Tudo'], ['entradas', 'Entradas'], ['gastos', 'Gastos'], ['movs', 'Metas']]} />
    {filtrando && <div className="ext-res">
      <span><b>{lista.length}</b> {lista.length === 1 ? 'item' : 'itens'}</span>
      {totEnt > 0 && <span className="pos">Entrou {R(totEnt)}</span>}
      {totSai > 0 && <span className="neg">Saiu {R(totSai)}</span>}
      <button className="add" onClick={limpar}><Icon n="x" s={13} />Limpar filtros</button>
    </div>}
    <Card title="Movimentações">
      {lista.length ? visiveis.map(x => x.c === 'compras' ? <LinhaCompra key={x.id} x={x} cartao={S.cartoes.find(c => c.id === x.cartao)} onEdit={() => editar(x)} onDel={() => del('compras', x.id)} /> : x.c === 'movs' ? <LinhaMeta key={x.id} x={x} meta={S.caixinhas.find(c => c.id === x.cx)?.nome || x.nome || 'meta excluída'} onEdit={() => editarMov(x)} onDel={() => del('movs', x.id)} /> : (
        <div className="row" key={x.id}>
          <span className={'dot ' + (x.c === 'entradas' ? 'in' : 'out')}><Icon n={x.c === 'entradas' ? 'up' : 'down'} s={14} /></span>
          <div className="grow"><div>{x.desc}</div><small>{dBR(x.data)} · {x.c === 'entradas' ? TIPO_ENT[x.tipo] : x.cat}{x.mes && ` · pras contas de ${nomeMes(x.mes).split(' ')[0].toLowerCase()}`}{x.forma === 'especie' && <span className="tag-esp">espécie</span>}</small>{x.div && <small className="nota">{notaReceber(recs.filter(r => r.conta === 'g' + x.id))}</small>}</div>
          <b className={x.c === 'entradas' ? 'pos' : 'neg'}>{x.c === 'entradas' ? '+' : '−'} {R(x.valor)}</b>
          {x.c === 'gastos' && !x.uberId && <IconBtn n="users" title="Dividir com alguém" onClick={() => open('dividir', { col: 'gastos', ids: [x.id], desc: x.desc, valor: x.valor, div: x.div })} />}
          {!x.uberId && <IconBtn n="edit" title="Editar" onClick={() => editar(x)} />}
          {x.uberId ? <span className="tag">Uber</span> : <IconBtn n="x" title="Excluir" onClick={() => del(x.c, x.id)} />}
        </div>
      )) : <Empty>{filtrando ? (periodo === 'mes' && busca ? <>Nada neste mês. <button className="add" onClick={() => setPeriodo('tudo')}>Buscar em todos os meses</button></> : 'Nada encontrado com esses filtros') : VAZIO[ver]}</Empty>}
      {lista.length > limite && <button className="s full-w ext-mais" onClick={() => setLimite(limite + 150)}>Mostrar mais ({lista.length - limite})</button>}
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
