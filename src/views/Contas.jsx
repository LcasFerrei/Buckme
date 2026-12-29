import { useState } from 'react'
import Receber from './Receber'
import { useStore } from '../store'
import Icon from '../components/Icon'
import { useSheet } from '../components/Sheet'
import { useDialog } from '../components/Dialog'
import CreditCard from '../components/CreditCard'
import { usePagar } from '../components/usePagar'
import FaturaChart from '../components/FaturaChart'
import UsoCartoes from '../components/UsoCartoes'
import GraficoCategorias from '../components/GraficoCategorias'
import { AddTile, Bar, Card, ContaRow, Empty, IconBtn, Mini, MonthNav, Seg } from '../components/ui'
import {
  anteciparConta, caixaHoje, contaPaga, contasDoMes, contasPorNome, descontoAntec, desfazerAntecipacao, fatura, faturaAtual, fechamentoDe, fimEmp, itensFatura,
  notaReceber, parcelaSerie, previsaoUber, recebiveis, restantesEmp, seriesFuturas, restosDaFatura, statusFatura, valorFatura,
} from '../lib/calc'
import { addM, br, dBR, diaMes, diaSemana, mesAtual, mesCurto, nomeMes, num, R, soma } from '../lib/format'

export default function Contas({ go, route }) {
  // aba e cartão aberto vêm do endereço (F5 volta pro mesmo lugar)
  const aba = route.seg || 'mes', cartao = route.cartao || null
  return <>
    <Seg value={aba} onChange={v => go('contas', { seg: v })}
      options={[['mes', 'Mês'], ['futuras', 'Futuras'], ['cartao', 'Cartões'], ['emp', 'Empréstimos'], ['receber', 'A receber']]} />
    {aba === 'mes' && <ContasMes go={go} />}
    {aba === 'futuras' && <Futuras />}
    {aba === 'cartao' && (cartao
      ? <CartaoDetalhe id={cartao} onBack={() => go('contas', { seg: 'cartao' })} />
      : <Cartoes onOpen={id => go('contas', { seg: 'cartao', cartao: id })} />)}
    {aba === 'emp' && <Emprestimos />}
    {aba === 'receber' && <Receber />}
  </>
}

/* ---------------- Mês ---------------- */
function ContasMes({ go }) {
  const { S, update } = useStore()
  const dlg = useDialog()
  const { open } = useSheet()
  const [mes, setMes] = useState(mesAtual)
  const pagar = usePagar()
  const cs = contasDoMes(S, mes), pago = soma(cs.filter(c => c.pago)), tot = soma(cs)
  const recs = recebiveis(S, mes), dosOutros = soma(recs)
  const pv = mes >= mesAtual() && mes <= addM(mesAtual(), 12) ? previsaoUber(S, mes, { caixa: Math.max(0, caixaHoje(S)), contarReceber: true }) : null

  // mês já todo pago: a dica é pro próximo
  const mesDica = cs.some(c => !c.pago) ? mes : addM(mes, 1)

  const editVal = async c => {
    const o = (c.k === 'e' ? S.emprestimos : S.contas).find(x => x.id === c.id)
    const r = await dlg.form({ titulo: c.desc, texto: nomeMes(mes), campos: [{ name: 'valor', label: 'Valor neste mês', valor: br(c.valor), tipo: 'money' }], ok: 'Continuar' })
    if (!r) return
    const v = num(r.valor)
    let modo = 'valor'
    if (o.pagos[mes] != null) modo = 'pago'
    else if (c.k === 'e') modo = 'parcela'
    else if (o.tipo === 'fixa') {
      modo = await dlg.escolher({
        titulo: 'Aplicar o novo valor onde?', texto: `Novo valor: ${R(v)}`,
        opcoes: [
          { v: 'valor', label: 'Em todos os meses ainda não pagos', desc: 'Muda o valor da conta fixa daqui pra frente' },
          { v: 'pago', label: `Só em ${nomeMes(mes)}`, desc: 'Marca este mês como pago com esse valor' },
        ],
      })
      if (!modo) return
    }
    update(s => {
      const x = (c.k === 'e' ? s.emprestimos : s.contas).find(y => y.id === c.id)
      if (modo === 'pago') x.pagos[mes] = v; else if (modo === 'parcela') x.parcela = v; else x.valor = v
    })
  }
  const dividir = c => { const o = S.contas.find(x => x.id === c.id); open('dividir', { col: 'contas', ids: [o.id], desc: o.desc, valor: c.valor, div: o.div, mes }) }
  const del = async id => {
    if (await dlg.confirmar({ titulo: 'Excluir esta conta?', texto: 'Ela some de todos os meses.', ok: 'Excluir', perigo: true, icone: 'trash' }))
      update(s => { s.contas = s.contas.filter(x => x.id !== id) })
  }

  return <>
    <MonthNav mes={mes} setMes={setMes} />
    <div className="split-view contas-mes">
    <div className="col-side">
    <div className="grid2" style={{ marginTop: 0 }}>
      <Mini label="Total do mês">{R(tot)}</Mini>
      <Mini label="Falta pagar" cls="warn">{R(tot - pago)}</Mini>
      {dosOutros > 0 && <>
        <Mini label="Falta receber" cls="pos">{R(soma(recs.filter(r => !r.recebido)))}</Mini>
        <Mini label="Total sem a parte dos outros">{R(tot - soma(recs.filter(r => r.tipo !== 'g')))}</Mini>
      </>}
    </div>
    {pv && <button className="uber-meta" onClick={() => go('uber', { seg: 'previsao', alvo: mes })}>
      <span className="mc-ico"><Icon n="car" s={20} /></span>
      <span className="grow"><b>Veja a meta na Uber</b><small>{pv.porSemana > 0 ? `${R(pv.porSemana)} até segunda, ${dBR(pv.semanas[0].cai).slice(0, 5)}${pv.urgente > 0 ? `, e mais ${R(pv.urgente)} antes disso` : ', pras contas'}` : pv.urgente > 0 ? `faltam ${R(pv.urgente)} antes do próximo pagamento` : 'quanto fazer por semana pras contas e metas'}</small></span>
      <Icon n="right" s={18} />
    </button>}
    {pv && <button className="uber-meta" onClick={() => open('dica', { m: mesDica })}>
      <span className="mc-ico"><Icon n="bulb" s={20} /></span>
      <span className="grow"><b>Dica: como fechar as contas</b><small>quanto pagar de cada uma em {nomeMes(mesDica).split(' ')[0].toLowerCase()} com o dinheiro que tem</small></span>
      <Icon n="right" s={18} />
    </button>}
    {cs.length > 0 && <GraficoCategorias key={mes} className="gcat-col" titulo={`Contas de ${nomeMes(mes).split(' ')[0].toLowerCase()}`} nota="o que pesa mais no mês, com faturas e empréstimos" cats={contasPorNome(cs)}
      item={c => <div className="row" key={c.k + c.id}>
        <div className="grow"><div>{c.pago ? 'Paga' : 'Falta pagar'}</div><small>dia {c.dia} · {c.info}</small></div><b className={c.pago ? 'mut' : ''}>{R(c.valor)}</b>
      </div>} />}
    </div>
    <div className="col-main">
    <Card title="Contas" action={{ label: 'Nova conta', onClick: () => open('conta') }}>
      <Bar p={tot ? pago / tot : 0} />
      {cs.length ? cs.map(c => (
        <ContaRow key={c.k + c.id} c={c} nota={notaReceber(recs.filter(r => r.conta === c.k + c.id))} onToggle={c.k === 'a' ? undefined : () => pagar(c.k, c.id, mes)}>
          {c.k === 'c' && <IconBtn n="users" title="Dividir com alguém" onClick={() => dividir(c)} />}
          {(c.k === 'c' || c.k === 'e') && <IconBtn n="edit" title="Mudar valor" onClick={() => editVal(c)} />}
          {c.k === 'c' && <IconBtn n="x" title="Excluir" onClick={() => del(c.id)} />}
        </ContaRow>
      )) : <Empty>Nenhuma conta neste mês</Empty>}
    </Card>
    </div>
    </div>
  </>
}

/* ---------------- Futuras ---------------- */
function Futuras() {
  const { S, update, toast } = useStore()
  const dlg = useDialog()
  const { open } = useSheet()
  const cur = mesAtual()
  const series = seriesFuturas(S)
  const fins = S.emprestimos.filter(e => restantesEmp(e) > 0)
  const totalFalta = series.reduce((t, g) => t + g.falta, 0)
  const [abertos, setAbertos] = useState({}) // séries com todas as parcelas à mostra
  const alternar = id => setAbertos({ ...abertos, [id]: !abertos[id] })
  // fechado: só a parcela do mês (ou, se não houver, a próxima em aberto)
  const visiveis = g => {
    if (abertos[g.itens[0].id]) return g.itens
    const doMes = g.itens.filter(c => c.data.slice(0, 7) === cur)
    return doMes.length ? doMes : g.abertas.slice(0, 1)
  }

  const del = async id => {
    if (await dlg.confirmar({ titulo: 'Excluir esta parcela?', ok: 'Excluir', perigo: true, icone: 'trash' }))
      update(s => { s.contas = s.contas.filter(x => x.id !== id) })
  }
  const delSerie = async g => {
    if (await dlg.confirmar({ titulo: `Excluir ${g.nome}?`, texto: `Todas as ${g.itens.length} parcela(s) serão apagadas.`, ok: 'Excluir tudo', perigo: true, icone: 'trash' }))
      update(s => { s.contas = s.contas.filter(x => !g.itens.some(i => i.id === x.id)) })
  }
  const antecipar = c => { update(s => anteciparConta(s, c.id)); toast('Antecipada: entrou como paga hoje') }
  const desfazer = c => { update(s => desfazerAntecipacao(s, c.id)); toast('Antecipação desfeita') }

  return <div className="split-view">
    <div className="col-side">
    <Card title="Próximos 6 meses">
      <table><thead><tr><th>Mês</th><th>Salário</th><th>Contas</th><th>Sobra</th></tr></thead><tbody>
        {[1, 2, 3, 4, 5, 6].map(i => {
          const m = addM(cur, i), c = soma(contasDoMes(S, m)) - soma(recebiveis(S, m).filter(r => !r.recebido && r.tipo !== 'g')), s = S.config.salario - c
          return <tr key={m}><td>{mesCurto(m)}</td><td>{R(S.config.salario)}</td><td className="neg">{R(c)}</td><td className={s >= 0 ? 'pos' : 'neg'}>{R(s)}</td></tr>
        })}
      </tbody></table>
      <small className="mut">Inclui contas, parcelas e faturas, já sem o que os outros vão te pagar. Sem contar Uber e extras.{!S.config.salario && ' Coloque seu salário em Ajustes.'}</small>
    </Card>
    {fins.length > 0 && <Card title="Quando cada empréstimo acaba">
      {fins.map(e => <div className="row" key={e.id}><div className="grow">{e.nome}</div><b>{nomeMes(fimEmp(e))}</b></div>)}
    </Card>}
    </div>

    <div className="col-main">
    <div className="sec-head">
      <div><h3 style={{ margin: 0 }}>Contas que vêm por aí</h3>{series.length > 0 && <small className="mut">{series.length} conta(s) · faltam {R(totalFalta)}</small>}</div>
      <button className="add" onClick={() => open('futura')}><Icon n="plus" s={14} />Conta futura</button>
    </div>
    {series.length === 0 && <Card><Empty>Nenhuma conta futura lançada</Empty></Card>}
    {series.map(g => (
      <Card key={g.itens[0].id} className="serie">
        <div className="card-head">
          <div style={{ minWidth: 0 }}><h2 style={{ margin: 0 }}>{g.nome}</h2><span className="tag">{g.cat}</span></div>
          <div style={{ display: 'flex', gap: 2 }}>
            <IconBtn n="edit" title="Editar nome/categoria" onClick={() => open('serie', { ids: g.itens.map(i => i.id), nome: g.nome, cat: g.cat, ...(g.itens[0].semanal && { valor: g.abertas[0]?.valor }) })} />
            <IconBtn n="users" title="Dividir com alguém" onClick={() => open('dividir', { col: 'contas', ids: g.itens.map(i => i.id), desc: g.nome, valor: Math.min(...g.itens.map(i => i.valor)), div: g.itens[0].div })} />
            <IconBtn n="trash" title="Excluir tudo" onClick={() => delSerie(g)} />
            {g.itens.length > 1 && <button className={'x seta' + (abertos[g.itens[0].id] ? ' aberta' : '')} onClick={() => alternar(g.itens[0].id)}
              title={abertos[g.itens[0].id] ? 'Ocultar parcelas' : 'Mostrar todas as parcelas'} aria-expanded={!!abertos[g.itens[0].id]}><Icon n="chevDown" s={20} /></button>}
          </div>
        </div>
        <div className="serie-sum">
          <div><small className="mut">Falta pagar</small><div className="big">{R(g.falta)}</div></div>
          {g.itens.length > 1 && <small className="mut" style={{ textAlign: 'right' }}>{g.pagas} de {g.total} pagas<br />termina em {mesCurto(g.itens[g.itens.length - 1].data.slice(0, 7))}</small>}
        </div>
        {g.itens.length > 1 && <Bar p={g.pagas / g.total} />}
        {visiveis(g).map(c => {
          const pago = contaPaga(c), parc = parcelaSerie(c)
          return <div className={'row' + (pago ? ' done' : '')} key={c.id}>
            <span className={'chk' + (pago ? ' on' : '')} aria-hidden="true">{pago && <Icon n="check" s={14} />}</span>
            <div className="grow">
              <div>{c.semanal ? `${diaSemana(c.data)}, ${dBR(c.data).slice(0, 5)}` : parc ? `Parcela ${parc}` : dBR(c.data)}</div>
              <small>{c.vencOriginal ? `Antecipada em ${dBR(c.data)} · vencia ${dBR(c.vencOriginal)}` : pago ? `Paga · ${dBR(c.data)}` : `Vence ${dBR(c.data)}`}</small>
            </div>
            <b className={pago ? 'mut' : ''}>{R(c.valor)}</b>
            {!pago && <button className="s sm" onClick={() => antecipar(c)}>Antecipei</button>}
            {c.vencOriginal && <button className="s sm" onClick={() => desfazer(c)}>Desfazer</button>}
            <IconBtn n="edit" title="Editar" onClick={() => open('futura', { c })} />
            <IconBtn n="x" title="Excluir parcela" onClick={() => del(c.id)} />
          </div>
        })}
        {g.itens.length > visiveis(g).length && !abertos[g.itens[0].id] &&
          <button className="ocultas" onClick={() => alternar(g.itens[0].id)}>+ {g.itens.length - visiveis(g).length} {g.itens[0].semanal ? 'semana(s)' : 'parcela(s)'} ocultas</button>}
      </Card>
    ))}
    </div>
  </div>
}

/* ---------------- Cartões ---------------- */
function Cartoes({ onOpen }) {
  const { S } = useStore()
  const { open } = useSheet()
  return <>
    <div className="cards">
      {S.cartoes.map(c => <CreditCard key={c.id} c={c} onClick={() => onOpen(c.id)} />)}
      <AddTile label="Adicionar cartão" onClick={() => open('cartao')} />
    </div>
    <UsoCartoes onOpen={onOpen} />
  </>
}

function CartaoDetalhe({ id, onBack }) {
  const { S, update } = useStore()
  const dlg = useDialog()
  const { open } = useSheet()
  const pagar = usePagar()
  const c = S.cartoes.find(x => x.id === id)
  const [m, setM] = useState(() => c ? faturaAtual(c, S) : mesAtual())
  if (!c) return <button className="back" onClick={onBack}><Icon n="left" s={18} /> Todos os cartões</button>

  const recs = recebiveis(S, m).filter(r => r.conta === 'f' + c.id)
  const itens = itensFatura(S, c.id, m), tot = valorFatura(S, c, m), st = statusFatura(c, m), pago = c.pagos[m] != null
  const restos = pago ? restosDaFatura(S, c.id, m) : [], parcelou = restos.some(x => x.parcelas > 1 || x.desc.startsWith('Parcelamento'))
  const cats = {}; itens.forEach(x => { const k = x.cat || 'Outros'; cats[k] = (cats[k] || 0) + x.parcela })
  const arr = Object.entries(cats).sort((a, b) => b[1] - a[1]), somaCats = arr.reduce((t, x) => t + x[1], 0)
  const delCompra = async x => {
    if (await dlg.confirmar({ titulo: 'Excluir esta compra?', texto: x.parcelas > 1 ? `${x.desc}: as ${x.parcelas} parcelas saem de todas as faturas.` : x.desc, ok: 'Excluir', perigo: true, icone: 'trash' }))
      update(s => { s.compras = s.compras.filter(y => y.id !== x.id) })
  }

  return <>
    <div className="detail-top">
      <button className="back" onClick={onBack}><Icon n="left" s={18} /> Cartões</button>
      <button className="add" onClick={() => open('cartao', { c, onDeleted: onBack })}><Icon n="edit" s={14} />Editar</button>
    </div>
    <div className="dash">
    <div className="col">
    <Card className="o2">
      <div className="mnav">
        <button className="x" onClick={() => setM(addM(m, -1))} aria-label="Fatura anterior"><Icon n="left" s={20} /></button>
        <div style={{ textAlign: 'center' }}><b>Fatura de {nomeMes(m)}</b><br />
          <small className="mut">fecha {dBR(fechamentoDe(c, m))} · vence {dBR(diaMes(m, c.venc))}</small></div>
        <button className="x" onClick={() => setM(addM(m, 1))} aria-label="Próxima fatura"><Icon n="right" s={20} /></button>
      </div>
      <div className="fat-head">
        <div><div className="big">{R(tot)}</div><span className={'tag' + (st === 'Fechada' ? ' tag-warn' : '')}>{restos.length ? (parcelou ? 'Parcelada' : 'Paga em parte') : st}</span>{restos.length > 0 && <small className="mut" style={{ display: 'block', marginTop: 6 }}>pagou {R(tot)} de {R(fatura(S, c.id, m))}</small>}{recs.length > 0 && <small className="nota">{notaReceber(recs)}</small>}</div>
        {(tot > 0 || pago) && <button className={pago ? 's' : 'b'} onClick={() => pagar('f', c.id, m)}>
          {pago ? 'Desfazer pagamento' : 'Pagar fatura'}</button>}
      </div>
    </Card>

    <Card className="o5" title="Compras nesta fatura" action={{ label: 'Compra', onClick: () => open('compra', { cartaoId: c.id }) }}>
      {itens.length ? itens.map(x => (
        <div className="row" key={x.id}>
          <div className="grow"><div>{x.desc}</div><small>{dBR(x.data)} · {x.cat || 'Outros'}{x.parcelas > 1 && ` · parcela ${x.n}/${x.parcelas}`}</small>{x.div && <small className="nota">{notaReceber(recs.filter(r => r.item === x.id))}</small>}</div>
          <b>{R(x.parcela)}</b><IconBtn n="users" title="Dividir com alguém" onClick={() => open('dividir', { col: 'compras', ids: [x.id], desc: x.desc, valor: x.valor, div: x.div })} /><IconBtn n="edit" title="Editar compra" onClick={() => open('compra', { x: S.compras.find(y => y.id === x.id) })} /><IconBtn n="x" title="Excluir compra" onClick={() => delCompra(x)} />
        </div>
      )) : <Empty>Nenhuma compra nesta fatura</Empty>}
    </Card>
    </div>
    <div className="col">
    <div className="o1 cc-wrap"><CreditCard c={c} grande /></div>
    <Card title="Faturas mês a mês" className="chart o3">
      <FaturaChart c={c} sel={m} onSel={setM} />
    </Card>
    {arr.length > 0 && <Card className="o4" title="Onde foi o dinheiro">
      {arr.map(([k, v]) => <div className="hb" key={k}><span>{k}</span><b>{R(v)} <small className="mut">{Math.round(v / somaCats * 100)}%</small></b><Bar p={v / arr[0][1]} /></div>)}
    </Card>}
    </div>
    </div>
  </>
}

/* ---------------- Empréstimos ---------------- */
function Emprestimos() {
  const { S, update } = useStore()
  const dlg = useDialog()
  const { open } = useSheet()
  const del = async id => {
    if (await dlg.confirmar({ titulo: 'Excluir este empréstimo?', texto: 'As parcelas somem das contas de todos os meses.', ok: 'Excluir', perigo: true, icone: 'trash' }))
      update(s => { s.emprestimos = s.emprestimos.filter(x => x.id !== id) })
  }
  const desfazer = async (e, a) => {
    if (await dlg.confirmar({ titulo: 'Desfazer a antecipação?', texto: `${a.parcelas.length} parcela(s) voltam a ficar em aberto.`, ok: 'Desfazer', icone: 'alert' }))
      update(s => { const x = s.emprestimos.find(y => y.id === e.id); x.antec = x.antec.filter(y => y.id !== a.id) })
  }

  return <div className="grid-cards">
    {S.emprestimos.map(e => {
      const rest = restantesEmp(e), pagas = e.total - rest
      const ver = () => open('parcelas', { id: e.id })
      return <Card key={e.id} className="emp-card" onClick={ev => !ev.target.closest('button') && ver()}>
        <div className="card-head">
          <h2 style={{ margin: 0, minWidth: 0 }}>{e.nome}</h2>
          <div style={{ display: 'flex', gap: 2 }}>
            <IconBtn n="edit" title="Editar" onClick={() => open('emprestimo', { e })} />
            <IconBtn n="trash" title="Excluir" onClick={() => del(e.id)} />
          </div>
        </div>
        <Bar p={pagas / e.total} /><small className="mut">{pagas} de {e.total} parcelas pagas{!rest && ' · quitado'}</small>
        <div className="grid2">
          <Mini label="Parcela">{R(e.parcela)}</Mini>
          <Mini label="Falta pagar" cls="neg">{R(rest * e.parcela)}</Mini>
          <Mini label="Vence todo dia">{e.dia}</Mini>
          <Mini label="Última parcela">{rest ? mesCurto(fimEmp(e)) : 'Quitado'}</Mini>
        </div>
        {(e.antec || []).map(a => (
          <div className="row" key={a.id}>
            <div className="grow"><div>{a.parcelas.length} parcela(s) antecipada(s)</div><small>pago em {dBR(a.data)}</small>{descontoAntec(e, a) > 0.005 && <small className="nota">economizou {R(descontoAntec(e, a))}</small>}</div>
            <b>{R(a.valor)}</b><IconBtn n="x" title="Desfazer antecipação" onClick={() => desfazer(e, a)} />
          </div>
        ))}
        <button className="s full-w" onClick={ver}><Icon n="list" s={16} /> {rest ? 'Ver parcelas e avisar pagamento' : 'Ver parcelas'}</button>
        {rest > 1 && <button className="s full-w" onClick={() => open('antecipar', { e })}><Icon n="check" s={16} /> Paguei várias de uma vez</button>}
      </Card>
    })}
    <AddTile label="Adicionar empréstimo" onClick={() => open('emprestimo')} />
  </div>
}
