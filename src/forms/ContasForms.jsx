import { useState } from 'react'
import { useStore } from '../store'
import { anteciparEmp, contasSemanais, escolherAntec, fimEmp, minTotalEmp, parcelasAbertas } from '../lib/calc'
import { CAT_CONTA } from '../lib/constants'
import { addDias, addM, br, dBR, diaMes, diaSemana, formData, hoje, mesAtual, mesCurto, num, R, uid } from '../lib/format'
import Divisao, { lerDivisao } from './Divisao'

export function ContaForm({ data, close }) {
  const { update, toast } = useStore()
  const [valor, setValor] = useState(''), [dv, setDv] = useState(null)
  const [tipo, setTipo] = useState(data ? 'unica' : 'fixa'), [venc, setVenc] = useState(data || hoje), [semanas, setSemanas] = useState('52')
  const n = Math.min(260, Math.max(1, parseInt(semanas) || 1)), semanal = tipo === 'semanal' && !!venc
  const salvar = e => {
    const d = formData(e), { div, erro } = lerDivisao(dv, num(d.valor))
    if (erro) return toast(erro)
    const c = { id: uid(), desc: d.desc, valor: num(d.valor), tipo: d.tipo, cat: d.cat, pagos: {}, ...(div && { div }) }
    if (d.tipo === 'semanal') {
      update(s => { s.contas.push(...contasSemanais(c, d.venc, n)) })
      toast(`${n} semana(s) lançada(s), toda ${diaSemana(d.venc)}`); return close()
    }
    if (d.tipo === 'fixa') { c.dia = +d.venc.slice(8); c.inicio = d.venc.slice(0, 7) } else c.data = d.venc
    update(s => { s.contas.push(c) }); toast('Conta adicionada'); close()
  }
  return (
    <form className="f" onSubmit={salvar}>
      <label className="full">Descrição<input name="desc" placeholder="aluguel, internet, celular…" required autoFocus /></label>
      <label>Valor<input name="valor" inputMode="decimal" placeholder="0,00" required value={valor} onChange={e => setValor(e.target.value)} /></label>
      <label>{semanal ? 'Primeira vez' : 'Vencimento'}<input type="date" name="venc" value={venc} onChange={e => setVenc(e.target.value)} required /></label>
      <label>Repete?<select name="tipo" value={tipo} onChange={e => setTipo(e.target.value)}><option value="fixa">Todo mês</option><option value="semanal">Toda semana</option><option value="unica">Só uma vez</option></select></label>
      {semanal && <label>Por quantas semanas?<input name="semanas" type="number" min="1" max="260" value={semanas} onChange={e => setSemanas(e.target.value)} required /></label>}
      <label className={semanal ? 'full' : ''}>Categoria<select name="cat">{CAT_CONTA.map(c => <option key={c}>{c}</option>)}</select></label>
      <Divisao value={dv} onChange={setDv} total={num(valor)} />
      <button className="b full">Adicionar conta</button>
      <small className="mut full">{semanal ? `Toda ${diaSemana(venc)}, até ${dBR(addDias(venc, (n - 1) * 7))}. Aparece no mês e em Futuras.` : 'Conta que muda de valor (luz, água)? Cadastre como fixa e ajuste no lápis a cada mês.'}</small>
    </form>
  )
}

/** Nova conta futura (com parcelas) ou edição de uma parcela (quando recebe `c`). */
export function FuturaForm({ c, close }) {
  const { update, toast } = useStore()
  const [valor, setValor] = useState(c ? br(c.valor) : ''), [dv, setDv] = useState(null)
  const salvar = e => {
    const d = formData(e), v = num(d.valor)
    if (!v) return toast('Informe o valor')
    if (c) {
      update(s => {
        const x = s.contas.find(y => y.id === c.id)
        x.desc = d.desc; x.valor = v; x.cat = d.cat
        if (x.vencOriginal) x.vencOriginal = d.venc  // antecipada: a data de pagamento fica, muda só o vencimento original
        else x.data = d.venc
        if (contaPagaRasc(x)) x.pagos = { [x.data.slice(0, 7)]: v }
      })
      toast('Conta atualizada'); return close()
    }
    const { div, erro } = lerDivisao(dv, v)
    if (erro) return toast(erro)
    const n = Math.max(1, parseInt(d.parcelas) || 1), antes = Math.max(0, parseInt(d.pagas) || 0)
    if (antes >= n) return toast('As já pagas têm que ser menos que o total de parcelas')
    const m0 = d.venc.slice(0, 7), dia = +d.venc.slice(8), grupo = uid()
    update(s => {
      for (let i = antes; i < n; i++) s.contas.push({ id: uid(), grupo, ...(antes && { antes }), desc: n > 1 ? `${d.desc.trim()} (${i + 1}/${n})` : d.desc, valor: v, tipo: 'unica', cat: d.cat, data: diaMes(addM(m0, i - antes), dia), pagos: {}, ...(div && { div }) })
    })
    toast(n > 1 ? `${n - antes} parcela(s) lançada(s)` : 'Conta futura lançada'); close()
  }
  return (
    <form className="f" onSubmit={salvar}>
      <label className="full">Descrição<input name="desc" defaultValue={c?.desc || ''} placeholder="IPVA, seguro, matrícula…" required autoFocus /></label>
      <label>{c ? 'Valor' : 'Valor de cada parcela'}<input name="valor" inputMode="decimal" value={valor} onChange={e => setValor(e.target.value)} placeholder="0,00" required /></label>
      {!c && <label>Total de parcelas<input name="parcelas" type="number" min="1" max="480" defaultValue="1" /></label>}
      {!c && <label>Já paguei quantas?<input name="pagas" type="number" min="0" max="479" defaultValue="0" /></label>}
      <label>{c ? 'Vencimento' : 'Próximo vencimento'}<input type="date" name="venc" defaultValue={c ? (c.vencOriginal || c.data) : `${addM(mesAtual(), 1)}-10`} required /></label>
      <label className={c ? '' : 'full'}>Categoria<select name="cat" defaultValue={c?.cat}>{CAT_CONTA.map(k => <option key={k}>{k}</option>)}</select></label>
      {!c && <Divisao value={dv} onChange={setDv} total={num(valor)} />}
      <button className="b full">{c ? 'Salvar' : 'Lançar conta futura'}</button>
    </form>
  )
}
const contaPagaRasc = x => x.pagos[x.data.slice(0, 7)] != null

/** Renomeia / troca a categoria de todas as parcelas de uma série. */
export function SerieForm({ ids, nome, cat, valor, close }) {
  const { update, toast } = useStore()
  const salvar = e => {
    const d = formData(e), grupo = uid()
    update(s => {
      s.contas.filter(x => ids.includes(x.id)).forEach(x => {
        const sufixo = x.desc.slice(x.desc.replace(/\s*\(\d+\/\d+\)$/, '').length)
        x.desc = d.nome + sufixo; x.cat = d.cat; x.grupo ||= grupo
        if (valor && num(d.valor) && !contaPagaRasc(x)) x.valor = num(d.valor)
      })
    })
    toast('Série atualizada'); close()
  }
  return (
    <form className="f" onSubmit={salvar}>
      <label className="full">Nome<input name="nome" defaultValue={nome} required autoFocus /></label>
      <label className="full">Categoria<select name="cat" defaultValue={cat}>{CAT_CONTA.map(k => <option key={k}>{k}</option>)}</select></label>
      {valor && <label className="full">Valor das que faltam pagar<input name="valor" inputMode="decimal" defaultValue={br(valor)} required /></label>}
      <button className="b full">Salvar</button>
      <small className="mut full">{valor ? `Vale para todas as ${ids.length} semanas. O que já foi pago não muda de valor.` : `Vale para todas as ${ids.length} parcelas. Pra mudar valor ou data de uma parcela, use o lápis dela.`}</small>
    </form>
  )
}

/** Novo empréstimo ou edição (quando recebe `e`). */
export function EmprestimoForm({ e, close }) {
  const { update, toast } = useStore()
  // com pagamento registrado no app, mudar o começo bagunçaria a numeração das parcelas já pagas
  const travado = !!e && (Object.keys(e.pagos).length > 0 || e.antec?.length > 0)
  const min = travado ? minTotalEmp(e) : 1
  const salvar = ev => {
    const d = formData(ev), parcela = num(d.parcela), total = parseInt(d.total) || 1
    if (!parcela) return toast('Informe o valor da parcela')
    if (total < min) return toast(`O total não pode ser menor que ${min}: já tem parcela paga até aí`)
    const novo = { nome: d.nome, parcela, total }
    if (travado) novo.dia = Math.min(31, Math.max(1, parseInt(d.dia) || e.dia))
    else Object.assign(novo, { pagasAntes: Math.max(0, Math.min(parseInt(d.pagas) || 0, total - 1)), inicio: d.venc.slice(0, 7), dia: +d.venc.slice(8) })
    update(s => { if (e) Object.assign(s.emprestimos.find(x => x.id === e.id), novo); else s.emprestimos.push({ id: uid(), ...novo, pagos: {} }) })
    toast(e ? 'Empréstimo atualizado' : 'Empréstimo adicionado'); close()
  }
  return (
    <form className="f" onSubmit={salvar}>
      <label className="full">Nome<input name="nome" defaultValue={e?.nome} placeholder="consignado, banco X…" required autoFocus /></label>
      <label>Valor da parcela<input name="parcela" inputMode="decimal" defaultValue={e ? br(e.parcela) : ''} placeholder="0,00" required /></label>
      <label>Total de parcelas<input name="total" type="number" min={min} defaultValue={e?.total} required /></label>
      {travado
        ? <label className="full">Vence todo dia<input name="dia" type="number" min="1" max="31" defaultValue={e.dia} required /></label>
        : <>
          <label>Já paguei quantas?<input name="pagas" type="number" min="0" defaultValue={e?.pagasAntes ?? 0} /></label>
          <label>Próxima parcela vence<input type="date" name="venc" defaultValue={e ? diaMes(e.inicio, e.dia) : hoje()} required /></label>
        </>}
      <button className="b full">{e ? 'Salvar' : 'Adicionar empréstimo'}</button>
      <small className="mut full">{travado ? 'Pra mudar quantas já foram pagas, desmarque a parcela no mês dela ou desfaça a antecipação.' : 'As parcelas aparecem sozinhas nas contas de cada mês.'}{e && ' Pagou parcelas antes da hora? Use “Paguei adiantado”.'}</small>
    </form>
  )
}

/** Parcelas do empréstimo pagas antes da hora, com ou sem desconto. `ps`: já veio escolhido da lista de parcelas. */
export function AntecipacaoForm({ e, ps: escolhidas, close }) {
  const { update, toast } = useStore()
  const max = parcelasAbertas(e).length
  const [qtd, setQtd] = useState(String(escolhidas?.length || 1)), [quais, setQuais] = useState('fim')
  const [valor, setValor] = useState(null) // null = ainda não mexeu: segue qtd x parcela
  const n = Math.max(0, Math.min(max, parseInt(qtd) || 0)), cheio = Math.round(n * e.parcela * 100) / 100
  const texto = valor ?? (n ? br(cheio.toFixed(2)) : ''), pago = num(texto)
  const ps = escolhidas ? parcelasAbertas(e).filter(x => escolhidas.includes(x.p)) : n ? escolherAntec(e, n, quais) : []
  const depois = { ...e, antec: [...(e.antec || []), { parcelas: ps.map(x => x.p) }] }, fim = fimEmp(depois)

  const salvar = ev => {
    const d = formData(ev)
    if (!n || n !== parseInt(qtd)) return toast(`Escolha de 1 a ${max} parcelas`)
    if (!pago) return toast('Informe quanto você pagou')
    update(s => anteciparEmp(s.emprestimos.find(x => x.id === e.id), { qtd: n, quais, ps: escolhidas, valor: pago, data: d.data || hoje() }))
    toast(fim ? cheio - pago > 0.005 ? `Pagamento registrado: você economizou ${R(cheio - pago)}` : 'Pagamento registrado' : 'Empréstimo quitado!'); close()
  }
  return (
    <form className="f" onSubmit={salvar}>
      <div className="full"><b>{e.nome}</b><br /><small className="mut">{escolhidas ? `${ps.length > 1 ? 'parcelas' : 'parcela'} ${ps.map(x => x.p).join(', ')} de ${e.total} · valor cheio ${R(cheio)}` : `faltam ${max} parcela(s) de ${R(e.parcela)}`}</small></div>
      {!escolhidas && <><div className="full chips">
        {[['fim', 'Últimas parcelas'], ['prox', 'Próximas parcelas']].map(([k, l]) => (
          <button type="button" key={k} className={'chip-opt' + (quais === k ? ' on' : '')} aria-pressed={quais === k} onClick={() => setQuais(k)}>{l}</button>
        ))}
      </div>
      <label>Quantas parcelas?<input name="qtd" type="number" min="1" max={max} value={qtd} onChange={x => setQtd(x.target.value)} required autoFocus /></label></>}
      <label className={escolhidas ? 'full' : ''}>{escolhidas ? 'Quanto você pagou (com o desconto, se teve)' : 'Quanto pagou no total'}<input name="valor" inputMode="decimal" value={texto} onChange={x => setValor(x.target.value)} required /></label>
      {!escolhidas && <button type="button" className="s full" onClick={() => setQtd(String(max))}>Quitei tudo ({max})</button>}
      <label className="full">Data do pagamento<input type="date" name="data" defaultValue={hoje()} max={hoje()} required /></label>
      {n > 0 && <div className="full div-res">
        <span>{fim ? <>Última parcela passa a ser <b>{mesCurto(fim)}</b></> : <b>Empréstimo quitado</b>}</span>
        {cheio - pago > 0.005 && pago > 0 && <span>Desconto <b className="pos">{R(cheio - pago)}</b></span>}
      </div>}
      <button className="b full">Registrar pagamento</button>
      <small className="mut full">{escolhidas ? '' : quais === 'fim' ? 'Encurta o empréstimo: as parcelas dos próximos meses continuam.' : 'Você fica sem parcela nos próximos meses, e o fim continua igual.'} O valor sai do caixa no mês do pagamento.</small>
    </form>
  )
}
