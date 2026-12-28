import { useState } from 'react'
import { useStore } from '../store'
import Icon from '../components/Icon'
import { usePagar } from '../components/usePagar'
import { Bar, Card, ContaRow, Empty, Mini, MonthNav } from '../components/ui'
import { corCartao, faturaAtual, notaReceber, recebiveis, resumo, restantesEmp, salarioDe, saldoCx, valorFatura } from '../lib/calc'
import { dBR, diaMes, mesAtual, R, uid } from '../lib/format'

export default function Inicio({ go }) {
  const { S, update, toast } = useStore()
  const [mes, setMes] = useState(mesAtual)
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
    <MonthNav mes={mes} setMes={setMes} />

    <div className="dash">
      <div className="col">
        <div className="hero o1">
          <small>Saldo do mês</small>
          <div className="hv">{R(r.saldo)}</div>
          <div className="hrow">
            <div><span className="dot in"><Icon n="up" s={15} /></span><small>Entrou</small><b>{R(r.entrou)}</b></div>
            <div><span className="dot out"><Icon n="down" s={15} /></span><small>Saiu</small><b>{R(r.saiu)}</b></div>
            {Math.abs(r.guardado) > .004 && <div className="larga"><span className="dot meta"><Icon n="target" s={15} /></span><small>{r.guardado > 0 ? 'Guardado nas metas' : 'Retirado das metas'}</small><b>{R(Math.abs(r.guardado))}</b></div>}
          </div>
        </div>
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
  </>
}
