import { useState } from 'react'
import { useStore } from '../store'
import Icon from '../components/Icon'
import { useDialog } from '../components/Dialog'
import { Card, Empty } from '../components/ui'
import { caixaHoje, mediaGastos, mediasUber, metasSemana, previsaoUber, ritmoCx, salarioDe } from '../lib/calc'
import { addM, br, dBR, diaMes, hoje, mesAtual, nomeMes, num, R } from '../lib/format'

const dm = d => dBR(d).slice(0, 5)
const sem = n => `${n} semana${n === 1 ? '' : 's'}`
const mesNome = m => nomeMes(m).split(' ')[0].toLowerCase()

/** Quanto fazer no Uber por semana pra quitar as contas e guardar pras metas. O Uber paga toda segunda. */
export default function UberPrevisao({ go, mes }) {
  const { S, update } = useStore()
  const dlg = useDialog()
  const cur = mesAtual(), h = hoje()
  const [alvo, setAlvo] = useState(() => mes || addM(cur, 1))
  const [caixaTxt, setCaixaTxt] = useState(() => br(Math.max(0, caixaHoje(S)).toFixed(2)))
  const media = mediaGastos(S)
  const [comGastos, setComGastos] = useState(false)
  const [gastosTxt, setGastosTxt] = useState(() => media ? br(Math.round(media)) : '')
  const [contarReceber, setContarReceber] = useState(true)
  const [salarioCaiu, setSalarioCaiu] = useState({})

  // próximo salário que entra na conta até o mês escolhido
  let prox = null
  for (let m = cur; m <= alvo && !prox; m = addM(m, 1)) { const s = salarioDe(S, m); if (s.data >= h) prox = s }
  const caiu = prox && (salarioCaiu[prox.m] ?? prox.lancado)

  const caixa = num(caixaTxt), gastosMes = comGastos ? num(gastosTxt) : 0
  const p = previsaoUber(S, alvo, { caixa, gastosMes, contarReceber, salarioCaiu })
  const mu = mediasUber(S), ritmo = ritmoCx(S, 'caixa')
  const metas = metasSemana(S), pMetas = metas.reduce((t, x) => t + x.porSemana, 0)
  const agora = p.porSemana, total = agora + pMetas, s1 = p.semanas[0]
  const bruto = mu.pctGastos != null && mu.pctGastos < 1 ? total / (1 - mu.pctGastos) : null

  const editarSalario = async () => {
    const r = await dlg.form({
      titulo: 'Seu salário', texto: 'Valor líquido, o que cai na conta.', campos: [
        { name: 'valor', label: 'Quanto cai', valor: br(S.config.salario), tipo: 'money', placeholder: '0,00', meia: true },
        { name: 'dia', label: 'Dia que cai', valor: S.config.diaSalario, tipo: 'km', meia: true }],
    })
    if (r) update(s => { s.config.salario = num(r.valor); s.config.diaSalario = Math.min(31, Math.max(1, parseInt(r.dia) || 5)) })
  }
  const definirPrazo = async x => {
    const v = await dlg.escolher({
      titulo: `${x.c.nome}: até quando?`, texto: `Faltam ${R(x.falta)}`,
      opcoes: [6, 9, 12, 18, 24].map(n => { const data = diaMes(addM(cur, n), +h.slice(8)); return { v: data, label: `Em ${n} meses (${nomeMes(data.slice(0, 7)).toLowerCase()})`, desc: `cerca de ${R(x.falta / (n * 52 / 12))} por semana` } }),
    })
    if (v) update(s => { s.caixinhas.find(c => c.id === x.c.id).data = v })
  }

  return <>
    <div className="pv-nav">
      <button className="x" disabled={alvo <= cur} onClick={() => setAlvo(addM(alvo, -1))} aria-label="Mês anterior"><Icon n="left" s={20} /></button>
      <div><small>Quitar tudo até o fim de</small><b>{nomeMes(alvo)}</b></div>
      <button className="x" disabled={alvo >= addM(cur, 12)} onClick={() => setAlvo(addM(alvo, 1))} aria-label="Próximo mês"><Icon n="right" s={20} /></button>
    </div>

    <div className="split-view">
      <div className="col-side">
        <div className="hero pv-hero">
          <small>{s1 ? `Meta desta semana · cai segunda, ${dm(s1.cai)}` : `Nenhuma segunda até ${dm(p.fim)}`}</small>
          <div className="hv">{R(s1 ? total : 0)}</div>
          <div className="hrow plain">
            <div><small>Pras contas</small><b>{R(agora)}</b><em>{agora ? `quitar até ${mesNome(alvo)}` : 'contas cobertas'}</em></div>
            <div><small>Pras metas</small><b>{R(pMetas)}</b><em>{pMetas ? metas.filter(x => x.porSemana).map(x => x.c.nome).join(', ') : 'defina o prazo abaixo'}</em></div>
          </div>
          <p className="pv-sub">É o lucro, já sem gasolina e gastos.{bruto > 0 && ` No app, cerca de ${R(bruto)} bruto.`}{mu.porHora > 0 && total > 0 && ` São umas ${Math.ceil(total / mu.porHora)} h no seu ritmo.`}{pMetas > 0 && agora > 0 && ' Se não der tudo, faça primeiro o das contas.'}</p>
        </div>

        {p.urgente > 0 && <div className="pv-alert perigo">
          <Icon n="alert" s={18} />
          <div><b>Faltam {R(p.urgente)} antes de {s1 ? `segunda, ${dm(s1.cai)}` : dm(p.fim)}</b><span>Vence antes do próximo pagamento do Uber, e o que você tem não cobre: {p.antes.map(e => `${e.desc} (${dm(e.venc)})`).join(', ') || 'gastos do dia a dia'}.</span></div>
        </div>}

        {agora > 0 && ritmo > 0 && <div className={'pv-alert ' + (ritmo >= agora ? 'ok' : 'warn')}>
          <Icon n={ritmo >= agora ? 'check' : 'gauge'} s={18} />
          <div><b>{ritmo >= agora ? 'No seu ritmo dá' : `Faltam ${R(agora - ritmo)} por semana`}</b><span>Nas últimas semanas foram {R(ritmo)}/semana pras contas.</span></div>
        </div>}

        <Card title="De onde vem o dinheiro" icon="wallet">
          <label className="pv-in"><span>Você tem hoje pras contas<small>calculado pelo app; ajuste pro valor real da conta</small></span>
            <span className="uf-in"><i>R$</i><input inputMode="decimal" value={caixaTxt} onChange={e => setCaixaTxt(e.target.value)} /></span></label>
          <div className="pv-in"><span>Salário{prox && ` de ${dm(prox.data)}`}<small>{S.config.salario ? `cai dia ${S.config.diaSalario}` : 'ainda não informado, então não entra na conta'}</small></span>
            <button className="s sm" onClick={editarSalario}>{S.config.salario ? R(S.config.salario) : 'Informar'}</button></div>
          {S.config.salario > 0 && prox && <label className="pv-chk"><input type="checkbox" checked={!!caiu} onChange={e => setSalarioCaiu({ ...salarioCaiu, [prox.m]: e.target.checked })} />
            <span>O salário de {dm(prox.data)} já está no valor de hoje<small>marque se já recebeu ou já lançou, pra não contar duas vezes</small></span></label>}
          <label className="pv-chk"><input type="checkbox" checked={comGastos} onChange={e => setComGastos(e.target.checked)} />
            <span>Incluir gastos do dia a dia<small>{media ? `média dos últimos meses: ${R(media)}/mês` : 'mercado, lanche, transporte…'}</small></span></label>
          {comGastos && <label className="pv-in"><span>Gastos por mês</span>
            <span className="uf-in"><i>R$</i><input inputMode="decimal" value={gastosTxt} onChange={e => setGastosTxt(e.target.value)} placeholder="0,00" /></span></label>}
          {p.aReceber > 0 && <label className="pv-chk"><input type="checkbox" checked={contarReceber} onChange={e => setContarReceber(e.target.checked)} />
            <span>Contar com o que vão te pagar<small>{R(p.aReceber)} das contas divididas. O que já venceu e não pagaram não entra.</small></span></label>}

          <div className="pv-conta">
            <div><span>Contas, faturas e parcelas <small>({p.contas.length})</small></span><b className="neg">− {R(p.totContas)}</b></div>
            {comGastos && <div><span>Gastos do dia a dia até {dm(p.fim)}</span><b className="neg">− {R(p.gastosTot)}</b></div>}
            <div><span>Você tem hoje</span><b>+ {R(caixa)}</b></div>
            {p.salarios.map(s => <div key={s.mes}><span>Salário {dm(s.venc)}</span><b>+ {R(s.valor)}</b></div>)}
            {contarReceber && p.aReceber > 0 && <div><span>Vão te pagar</span><b>+ {R(p.aReceber)}</b></div>}
            {p.urgente > 0 && <div><span>Conseguir antes de {s1 ? dm(s1.cai) : dm(p.fim)}</span><b>+ {R(p.urgente)}</b></div>}
            <div><span>Uber pras contas ({sem(p.K)})</span><b>+ {R(p.totalUber)}</b></div>
            <div className="tot"><span>Sobra em {dm(p.fim)}</span><b className={p.sobraFim >= -0.005 ? 'pos' : 'neg'}>{R(Math.abs(p.sobraFim) < 0.005 ? 0 : p.sobraFim)}</b></div>
          </div>
        </Card>
      </div>

      <div className="col-main">
        <Card title="Veja a meta na Uber" icon="target">
          {p.antes.length > 0 && <div className={'pv-sem' + (p.urgente ? '' : ' livre')}>
            <div className="pv-sn"><Icon n={p.urgente ? 'alert' : 'check'} s={15} /></div>
            <div className="grow"><div>Antes do próximo pagamento</div>
              <small className="pv-paga">{p.antes.map(e => `${e.desc} ${R(e.valor)} (${dm(e.venc)})`).join(' · ')}</small></div>
            <div className="pv-sv"><b>{p.urgente ? R(p.urgente) : 'coberto'}</b>{p.urgente > 0 && <small>faltando</small>}</div>
          </div>}
          {p.semanas.length ? p.semanas.map(w => (
            <div className={'pv-sem' + (w.valor ? '' : ' livre')} key={w.n}>
              <div className="pv-sn"><b>{w.n}</b></div>
              <div className="grow">
                <div>Cai segunda, {dm(w.cai)}</div>
                <small>rodando de {dm(w.ini)} a {dm(w.ate)}</small>
                <small className="pv-paga">{w.vencem.length ? 'segura: ' + w.vencem.map(e => `${e.desc} ${R(e.valor)} (${dm(e.data)})`).join(' · ') : w.valor ? 'guarda pras próximas contas' : 'nenhuma conta nessa semana'}</small>
              </div>
              <div className="pv-sv">
                <b>{w.valor + pMetas ? R(w.valor + pMetas) : 'livre'}</b>
                {pMetas > 0 && <small>contas {R(w.valor)}<br />metas {R(pMetas)}</small>}
              </div>
            </div>
          )) : <Empty>Nenhum pagamento do Uber até o fim do mês. Avance um mês ali em cima.</Empty>}
          <small className="mut pv-nota">O Uber cai toda segunda pelo que você rodou até domingo. Quando uma conta grande vem logo, a meta divide ela pelas semanas que faltam.</small>
        </Card>

        <Card title="Metas que entram na semana" icon="plane">
          {metas.map(x => (
            <div className="pv-meta" key={x.c.id}>
              <div className="grow"><b>{x.c.nome}</b>
                <small>{!x.c.meta ? 'sem valor definido' : !x.falta ? 'meta batida' : x.semanas ? `faltam ${R(x.falta)} · ${sem(x.semanas)} até ${dBR(x.c.data)}` : `faltam ${R(x.falta)} · sem prazo`}</small></div>
              {x.porSemana > 0 && <b>{R(x.porSemana)}/sem</b>}
              {x.falta > 0 && <button className="s sm" onClick={() => definirPrazo(x)}>{x.semanas ? 'Mudar prazo' : 'Definir prazo'}</button>}
              {!x.c.meta && <button className="s sm" onClick={() => go('metas', { meta: x.c.id })}>Definir valor</button>}
            </div>
          ))}
          <small className="mut pv-nota">Só entra na meta da semana o que tem valor e prazo.</small>
        </Card>

        <Card title="Linha do tempo do caixa" icon="list">
          {p.linha.length ? p.linha.map((e, i) => (
            <div className="row pv-ev" key={i}>
              <span className={'dot ' + (e.tipo !== 'conta' ? 'in' : 'out')}><Icon n={e.tipo !== 'conta' ? 'up' : 'down'} s={14} /></span>
              <div className="grow">
                <div>{e.desc}</div>
                <small>{e.atrasada ? <span className="neg">venceu {dBR(e.venc)}</span> : dBR(e.data)}{e.info ? ` · ${e.info}` : ''}</small>
              </div>
              <div className="pv-sv">
                <b className={e.tipo !== 'conta' ? 'pos' : ''}>{e.tipo !== 'conta' ? '+' : '−'} {R(e.valor)}</b>
                <small>caixa depois: {R(Math.max(0, e.saldo))}</small>
              </div>
            </div>
          )) : <Empty>Nenhuma conta em aberto até {dBR(p.fim)}</Empty>}
          <small className="mut pv-nota">Seguindo as metas da semana, o caixa nunca fica negativo num vencimento. Conta já marcada como paga não entra.</small>
        </Card>
      </div>
    </div>
  </>
}
