import { useEffect, useState } from 'react'
import { useStore } from '../store'
import Icon from '../components/Icon'
import { caixaHoje, fatosDica, mediaGastos, planoFechar, uberPorSemana } from '../lib/calc'
import { textoDica } from '../lib/dica'
import { br, dBR, nomeMes, num, R } from '../lib/format'

const dia = d => dBR(d).slice(0, 5)

/** Como fechar as contas até o fim do mês `m`: o plano é calculado aqui; a IA (opcional) explica. */
export default function DicaContas({ m }) {
  const { S } = useStore()
  const [f, setF] = useState(() => ({
    caixa: br(Math.max(0, caixaHoje(S)).toFixed(2)), uber: br(Math.floor(uberPorSemana(S))), gastos: br(Math.round(mediaGastos(S))),
  }))
  const [ia, setIa] = useState({}) // { indo, erro, r }
  const [temChave, setTemChave] = useState(false), [copia, setCopia] = useState(null) // copia: null | 'ok' | 'falhou'
  useEffect(() => { fetch('/api/dica').then(r => r.ok && r.json()).then(j => setTemChave(!!j?.configurado)).catch(() => {}) }, [])
  const set = k => e => { setF({ ...f, [k]: e.target.value }); setIa({}); setCopia(null) }
  const p = planoFechar(S, m, { caixa: num(f.caixa), uber: num(f.uber), gastosMes: num(f.gastos) })

  // o link abre o Claude sozinho; aqui só copia (o plano não vai no endereço, pra não ficar no histórico do navegador)
  const copiar = async () => {
    try { await navigator.clipboard.writeText(textoDica(fatosDica(S, p))); setCopia('ok') } catch { setCopia('falhou') }
  }
  const pedir = async () => {
    setIa({ indo: true })
    try {
      const r = await fetch('/api/dica', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(fatosDica(S, p)) })
      const j = await r.json().catch(() => ({}))
      setIa(r.ok ? { r: j } : { erro: r.status === 401 ? 'Sua sessão acabou. Recarregue a página e entre de novo.' : j.erro || 'Não deu pra pedir a dica agora.' })
    } catch { setIa({ erro: 'Sem conexão com o servidor.' }) }
  }

  const tom = p.buraco ? 'perigo' : p.falta ? 'warn' : 'ok'
  return (
    <div className="dica">
      <div className={'pv-alert ' + tom}>
        <Icon n={tom === 'ok' ? 'check' : 'alert'} s={20} />
        <div>
          <b>{p.buraco ? `Faltam ${R(p.buraco)} até ${dia(p.buracoEm)}, mesmo sem pagar os cartões` : p.falta ? `Faltam ${R(p.falta)} pra pagar as faturas inteiras` : 'Dá pra pagar tudo em dia'}</b>
          <span>{p.buraco ? 'Tente adiar ou negociar uma das contas antes desse dia, ou fazer mais Uber.' : p.falta ? 'O plano guarda primeiro o dinheiro das contas que não dá pra pagar em parte e põe o que sobra nos cartões.' : 'Seguindo as datas abaixo, o dinheiro chega antes de cada conta.'}</span>
        </div>
      </div>

      <div className="f">
        <label className="full">Dinheiro que tenho hoje<input name="caixa" inputMode="decimal" value={f.caixa} onChange={set('caixa')} placeholder="0,00" /></label>
        <label>Uber por semana (lucro)<input name="uber" inputMode="decimal" value={f.uber} onChange={set('uber')} placeholder="0,00" /></label>
        <label>Gastos do dia a dia no mês<input name="gastos" inputMode="decimal" value={f.gastos} onChange={set('gastos')} placeholder="0,00" /></label>
      </div>

      <h3>Plano até o fim de {nomeMes(m).split(' ')[0].toLowerCase()}</h3>
      {p.linha.map((e, i) => {
        const cartao = e.k === 'f', parte = cartao && e.fica > 0
        return (
          <div className="row" key={i}>
            <span className={'dot ' + (e.tipo === 'conta' ? 'out' : 'in')}><Icon n={cartao ? 'card' : e.tipo === 'conta' ? 'down' : 'up'} s={14} /></span>
            <div className="grow">
              <div>{e.desc}</div>
              <small>{e.atrasada ? 'venceu ' + dia(e.venc) : dia(e.data)} · {e.saldo >= 0 ? `fica com ${R(e.saldo)}` : `faltam ${R(-e.saldo)}`}</small>
              {parte && <small className="nota">{e.pagar > 0 ? `pague só essa parte de ${R(e.valor)}` : `sem dinheiro pra ela: ${R(e.valor)}`} · fica {R(e.fica)}</small>}
              {parte && e.pagar < e.valor * .15 && <small className="neg">abaixo do mínimo mais comum, 15% ({R(e.valor * .15)}): fale com o banco antes de {dia(e.data)}</small>}
            </div>
            <b className={e.tipo !== 'conta' ? 'pos' : parte ? 'warn' : ''}>{e.tipo !== 'conta' && '+ '}{R(cartao ? e.pagar : e.valor)}</b>
          </div>
        )
      })}

      {p.falta > 0 && <div className="pv-alert warn">
        <Icon n="card" s={20} />
        <div><b>Antes de pagar só uma parte</b><span>O que fica na fatura paga juros altos. Veja no app do banco quanto sai <strong>parcelar a fatura</strong>, que costuma ser mais barato, e qual é o pagamento mínimo: abaixo dele conta como atraso.{p.sobra > 0.005 && !p.buraco && ` No fim do mês ainda devem sobrar ${R(p.sobra)} pra abater.`}</span></div>
      </div>}

      <a className="b full-w dica-abrir" href="https://claude.ai/new" target="_blank" rel="noreferrer" onClick={copiar}><Icon n="bulb" s={16} /> Copiar e abrir o Claude</a>
      {copia === 'ok' ? <p className="dica-copiado" role="status"><Icon n="check" s={14} /> Copiado! No Claude, cole na caixa de mensagem e envie.</p>
        : copia === 'falhou' ? <label className="dica-manual">Não deu pra copiar sozinho. Copie o texto abaixo e cole no Claude:
          <textarea readOnly rows={6} value={textoDica(fatosDica(S, p))} onFocus={e => e.target.select()} /></label>
          : <small className="fhint">Usa a sua conta do Claude, sem custo a mais. O texto leva os nomes, datas e valores das contas deste plano. Nomes de quem te deve não vão.</small>}

      {ia.r?.configurado && <section className="dica-ia" aria-live="polite">
        <h3><Icon n="bulb" s={15} /> Dica do Claude</h3>
        <p>{ia.r.resumo}</p>
        <ol>{ia.r.passos.map((x, i) => <li key={i}><b>{x.titulo}</b><span>{x.detalhe}</span></li>)}</ol>
        {ia.r.cuidado && <p className="warn">{ia.r.cuidado}</p>}
        <small className="mut">A IA pode errar. Confira os valores com o plano acima e com o seu banco.</small>
      </section>}
      {ia.r?.configurado === false && <p className="mut" role="status">A dica escrita pela IA ainda não está ligada: falta criar o secret ANTHROPIC_API_KEY no painel da Cloudflare. O plano acima funciona sem ela.</p>}
      {ia.erro && <p className="neg" role="alert">{ia.erro}</p>}
      {temChave && !ia.r && <>
        <button className="s full-w" disabled={ia.indo} onClick={pedir}><Icon n="bulb" s={16} /> {ia.indo ? 'Pensando… pode levar um minuto' : 'Explicar com o Claude'}</button>
        <small className="fhint">A resposta aparece aqui mesmo e é cobrada na sua chave da API. Envia os mesmos dados.</small>
      </>}
    </div>
  )
}
