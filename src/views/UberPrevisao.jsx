import { useState } from 'react'
import { useStore } from '../store'
import Icon from '../components/Icon'
import { Card, Empty } from '../components/ui'
import { mediaGastos, mediasUber, previsaoUber, resumo, ritmoCx, somaDias } from '../lib/calc'
import { addM, br, dBR, mesAtual, nomeMes, num, R } from '../lib/format'

const dm = d => dBR(d).slice(0, 5)
const sem = n => `${n} semana${n === 1 ? '' : 's'}`

export default function UberPrevisao() {
  const { S } = useStore()
  const cur = mesAtual()
  const [alvo, setAlvo] = useState(() => addM(cur, 1))
  const [caixaTxt, setCaixaTxt] = useState(() => br(Math.max(0, Math.round(resumo(S, cur).saldo * 100) / 100).toFixed(2)))
  const media = mediaGastos(S)
  const [comGastos, setComGastos] = useState(false)
  const [gastosTxt, setGastosTxt] = useState(() => media ? br(Math.round(media)) : '')

  const caixa = num(caixaTxt), gastosMes = comGastos ? num(gastosTxt) : 0
  const [contarReceber, setContarReceber] = useState(true)
  const p = previsaoUber(S, alvo, { caixa, gastosMes, contarReceber })
  const pctCaixa = S.caixinhas.find(c => c.tipo === 'caixa')?.pct || 0
  const mu = mediasUber(S), ritmo = ritmoCx(S, 'caixa')
  const lucroDe = v => pctCaixa ? v / (pctCaixa / 100) : v
  const brutoDe = v => mu.pctGastos != null && mu.pctGastos < 1 ? lucroDe(v) / (1 - mu.pctGastos) : null
  const agora = p.porSemana, livreDesde = p.fases.find(f => f.valor === 0)
  const nada = !p.urgente && !p.totalUber

  return <>
    <div className="pv-nav">
      <button className="x" disabled={alvo <= cur} onClick={() => setAlvo(addM(alvo, -1))} aria-label="Mês anterior"><Icon n="left" s={20} /></button>
      <div><small>Quitar tudo até o fim de</small><b>{nomeMes(alvo)}</b></div>
      <button className="x" disabled={alvo >= addM(cur, 12)} onClick={() => setAlvo(addM(alvo, 1))} aria-label="Próximo mês"><Icon n="right" s={20} /></button>
    </div>

    <div className="split-view">
      <div className="col-side">
        <div className="hero pv-hero">
          {nada ? <>
            <small>Até {dBR(p.fim)}</small>
            <div className="hv">Tudo coberto</div>
            <p className="pv-sub">O que você tem hoje mais o salário pagam todas as contas. Sobra {R(p.sobraFim)} — o Uber pode ir todo pras metas.</p>
          </> : <>
            <small>{p.fases.length > 1 && agora ? `Nas próximas ${sem(p.fases[0].ate)}, coloque nas contas` : 'Coloque nas contas, por semana'}</small>
            <div className="hv">{R(agora)}<span>/semana</span></div>
            {agora > 0 && <div className="hrow plain">
              <div><small>Lucro no Uber</small><b>{R(lucroDe(agora))}</b><em>{pctCaixa && pctCaixa !== 100 ? `${pctCaixa}% vai pras contas` : 'tudo pras contas'}</em></div>
              <div><small>Bruto no app</small><b>{brutoDe(agora) != null ? `≈ ${R(brutoDe(agora))}` : '–'}</b><em>{mu.pctGastos != null ? `gasolina e gastos ≈ ${Math.round(mu.pctGastos * 100)}%` : 'lance semanas pra estimar'}</em></div>
            </div>}
            {agora > 0 && mu.porHora > 0 && <p className="pv-sub">≈ {Math.ceil(lucroDe(agora) / mu.porHora)} h online por semana no seu ritmo ({R(mu.porHora)}/h)</p>}
          </>}
        </div>

        {p.urgente > 0 && <div className="pv-alert perigo">
          <Icon n="alert" s={18} />
          <div><b>Precisa de {R(p.urgente)} agora</b><span>Tem conta vencida ou vencendo antes de fechar a 1ª semana, e o que você tem hoje não cobre.</span></div>
        </div>}

        {!nada && agora > 0 && <div className={'pv-alert ' + (ritmo >= agora ? 'ok' : ritmo > 0 ? 'warn' : '')}>
          <Icon n={ritmo >= agora ? 'check' : 'gauge'} s={18} />
          {ritmo > 0
            ? <div><b>{ritmo >= agora ? 'No seu ritmo dá' : `Faltam ${R(agora - ritmo)} por semana`}</b><span>Nas últimas semanas foram {R(ritmo)}/semana pras contas.</span></div>
            : <div><b>Sem histórico do Uber</b><span>Lance as semanas pra comparar com o seu ritmo.</span></div>}
        </div>}

        <Card title="De onde vem o dinheiro" icon="wallet">
          <label className="pv-in"><span>Você tem hoje pras contas<small>saldo do mês no app — ajuste pro valor real da conta</small></span>
            <span className="uf-in"><i>R$</i><input inputMode="decimal" value={caixaTxt} onChange={e => setCaixaTxt(e.target.value)} /></span></label>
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
            {!S.config.salario && <div className="mut"><span>Salário não configurado — coloque em Ajustes</span></div>}
            {p.urgente > 0 && <div><span>Conseguir agora</span><b>+ {R(p.urgente)}</b></div>}
            <div><span>Uber ({sem(p.K)})</span><b>+ {R(p.totalUber)}</b></div>
            <div className="tot"><span>Sobra em {dm(p.fim)}</span><b className={p.sobraFim >= 0 ? 'pos' : 'neg'}>{R(p.sobraFim)}</b></div>
          </div>
        </Card>
      </div>

      <div className="col-main">
        {p.fases.length > 0 && !nada && <Card title="Plano" icon="target">
          <div className="pv-fases">
            {p.fases.map((f, i) => (
              <div className={'pv-fase' + (f.valor ? '' : ' livre')} key={i}>
                <small>{f.de === f.ate ? `Semana ${f.de}` : `Semanas ${f.de} a ${f.ate}`}</small>
                <b>{f.valor ? `${R(f.valor)}/sem` : 'Livre'}</b>
                <span>{f.valor ? (f.aperto === p.fim ? `até o fim do mês` : `pra pagar até ${dm(f.aperto)}`) : 'pode ir pras metas'}</span>
              </div>
            ))}
          </div>
          {livreDesde && p.fases.length > 1 && <small className="mut pv-nota">Depois da semana {livreDesde.de - 1} as contas de {nomeMes(alvo).split(' ')[0].toLowerCase()} já estão garantidas.</small>}
        </Card>}

        <Card title="Semana a semana" icon="calendar">
          {p.semanas.length ? p.semanas.map(w => (
            <div className={'pv-sem' + (w.valor ? '' : ' livre')} key={w.n}>
              <div className="pv-sn"><b>{w.n}</b></div>
              <div className="grow">
                <div>{dm(w.n === 1 ? w.ini : somaDias(w.ini, 1))} a {dm(w.ate)}</div>
                <small>{w.vencem.length ? 'vence: ' + w.vencem.map(e => `${e.desc} (${dm(e.data)})`).join(' · ') : 'nenhuma conta vence'}</small>
              </div>
              <div className="pv-sv">
                <b>{w.valor ? R(w.valor) : 'livre'}</b>
                {w.valor > 0 && <small>total {R(w.acumulado)}</small>}
              </div>
            </div>
          )) : <Empty>Menos de uma semana até o fim do mês</Empty>}
          {p.depois.length > 0 && <small className="mut pv-nota">Depois da última semana completa ainda vence: {p.depois.map(e => `${e.desc} (${dm(e.data)})`).join(' · ')} — já está incluído no plano.</small>}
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
          <small className="mut pv-nota">Seguindo o plano, o caixa nunca fica negativo num vencimento. Conta já marcada como paga não entra.</small>
        </Card>
      </div>
    </div>
  </>
}
