import { useState } from 'react'
import { useStore } from '../store'
import Icon from '../components/Icon'
import GastosCategoria from '../components/GastosCategoria'
import { usePagar } from '../components/usePagar'
import { Bar, Card, ContaRow, Empty, Mini, MonthNav } from '../components/ui'
import { corCartao, faturaAtual, notaReceber, recebiveis, resumo, restantesEmp, salarioDe, saldoCx, totalHoje, valorFatura } from '../lib/calc'
import { saldoCarteira, usaCarteira } from '../lib/carteira'
import { useSheet } from '../components/Sheet'
import { dBR, diaMes, mesAtual, nomeMes, R, uid } from '../lib/format'

/** Abre com o total que tem hoje e onde gastou no mês; o resto do mês fica atrás do botão. */
export default function Inicio({ go }) {
  const { S, update, toast } = useStore()
  const [mes, setMes] = useState(mesAtual), [aberto, setAberto] = useState(false)
  const tenho = totalHoje(S)
  const { open } = useSheet()
  const temCart = usaCarteira(S), cart = temCart ? saldoCarteira(S) : 0
  const pagar = usePagar()
  const r = resumo(S, mes), pend = r.cs.filter(c => !c.pago), recs = recebiveis(S, mes)
  const cxs = S.caixinhas.filter(c => c.tipo !== 'caixa')
  const divida = S.emprestimos.reduce((t, e) => t + restantesEmp(e) * e.parcela, 0)
  const alertas = S.moto.km ? S.moto.itens.filter(i => i.ultimo + i.intervalo - S.moto.km < 500) : []

  const lancarSalario = () => {
    update(s => { s.entradas.push({ id: uid(), tipo: 'salario', desc: 'Salário', valor: S.config.salario, data: salarioDe(S, mes).data, mes }) })
    toast('Salário lançado')
  }

  return <>
    <div className="hero">
      <small>Dinheiro que tenho hoje</small>
      <div className="hv">{R(tenho.total)}</div>
      <div className="hrow">
        <div><span className="dot in"><Icon n="wallet" s={15} /></span><small>Livre pras contas</small><b>{R(tenho.livre)}</b></div>
        <div><span className="dot meta"><Icon n="target" s={15} /></span><small>Guardado nas metas</small><b>{R(tenho.metas)}</b></div>
      </div>
      {temCart
        ? <button className="hero-cart" onClick={() => open('carteira')}>
          <Icon n="wallet" s={15} /><span>Na carteira <b>{R(cart)}</b></span><span className="sep" /><span>No banco / Pix <b>{R(tenho.livre - cart)}</b></span><Icon n="right" s={15} />
        </button>
        : <button className="hero-cart vazio" onClick={() => open('carteira')}><Icon n="wallet" s={15} />Tenho dinheiro em espécie<Icon n="right" s={15} /></button>}
    </div>
    <button className="s full-w ini-abrir" aria-expanded={aberto} onClick={() => { setAberto(!aberto); setMes(mesAtual()) }}>{aberto ? 'Esconder detalhes' : 'Ver detalhes do mês'} <Icon n="chevDown" s={16} /></button>

    {aberto && <MonthNav mes={mes} setMes={setMes} />}
    <GastosCategoria mes={mes} />

    {aberto && <>
    <div className="dash">
      <div className="col">
        <Card className="o1" title={`Resumo de ${nomeMes(mes).split(' ')[0].toLowerCase()}`} icon="list">
          <div className="grid2" style={{ margin: 0 }}>
            <Mini label="Saldo do mês" cls={r.saldo >= 0 ? 'pos' : 'neg'}>{R(r.saldo)}</Mini>
            <Mini label="Entrou">{R(r.entrou)}</Mini>
            <Mini label="Saiu">{R(r.saiu)}</Mini>
            <Mini label={r.guardado < 0 ? 'Voltou das metas' : 'Foi pras metas'} cls="meta-cor">{R(Math.abs(r.guardado))}</Mini>
          </div>
        </Card>
        <Card className="o3" title="Contas a pagar" icon="receipt">
          {pend.length ? pend.slice(0, 6).map(c => <ContaRow key={c.k + c.id} c={c} nota={notaReceber(recs.filter(x => x.conta === c.k + c.id))} onToggle={() => pagar(c.k, c.id, mes)} />)
            : <Empty>Tudo pago neste mês</Empty>}
          {pend.length > 6 && <button className="s" onClick={() => go('contas')}>Ver todas ({pend.length})</button>}
        </Card>
        <Card className="o5" title="Caixinhas" icon="wallet">
          {cxs.map(c => {
            const s = saldoCx(S, c.id)
            return <div className="row link" key={c.id} onClick={() => go('metas')}>
              <div className="grow"><div>{c.nome}</div>{c.meta > 0 && <Bar p={s / c.meta} />}</div>
              <b>{R(s)}</b>{c.meta > 0 && <small>/ {R(c.meta)}</small>}
            </div>
          })}
        </Card>
      </div>
      <div className="col">
        <Card className="o2">
          <div className="grid2" style={{ margin: 0 }}>
            <Mini label="Ainda a pagar">{R(r.aPagar)}</Mini>
            <Mini label="Sobra prevista" cls={r.previsto >= 0 ? 'pos' : 'neg'}>{R(r.previsto)}</Mini>
          </div>
          {r.aReceber > 0 && <button className="s full-w" onClick={() => go('contas', { seg: 'receber' })}><Icon n="users" s={16} /> A receber dos outros · {R(r.aReceber)}</button>}
          <div className="split">
            {[['Salário', r.sal], ['Extras', r.ext], ['Uber', r.ub], ['Gastos', r.g]].map(([l, v]) => <div key={l}><small>{l}</small><b>{R(v)}</b></div>)}
          </div>
          {!r.sal && S.config.salario > 0 &&
            <button className="s full-w" onClick={lancarSalario}><Icon n="plus" s={16} /> Lançar salário deste mês · {R(S.config.salario)}</button>}
        </Card>
        {S.cartoes.length > 0 && <Card className="o4" title="Cartões" icon="card">
          {S.cartoes.map(c => {
            const m = faturaAtual(c, S)
            return <div className="row link" key={c.id} onClick={() => go('contas', { seg: 'cartao', cartao: c.id })}>
              <span className="ccdot" style={{ background: corCartao(c).bg }} />
              <div className="grow"><div>{c.nome}</div><small>vence {dBR(diaMes(m, c.venc))}</small></div>
              <b>{R(valorFatura(S, c, m))}</b>
            </div>
          })}
        </Card>}
        {divida > 0 && <Card className="o6" title="Empréstimos">
          <div className="big neg">{R(divida)}</div>
          <small className="mut">ainda a pagar em {S.emprestimos.filter(e => restantesEmp(e) > 0).length} empréstimo(s)</small>
        </Card>}
        {alertas.length > 0 && <Card className="o7" title="Atenção na moto" icon="alert">
          {alertas.map(i => {
            const f = i.ultimo + i.intervalo - S.moto.km
            return <div className="row" key={i.id}><div className="grow">{i.nome}</div>
              <b className={f < 0 ? 'neg' : 'warn'}>{f < 0 ? `atrasado ${-f} km` : `faltam ${f} km`}</b></div>
          })}
        </Card>}
      </div>
    </div>
    </>}
  </>
}
