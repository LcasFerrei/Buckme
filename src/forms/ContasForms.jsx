import { useState } from 'react'
import { useStore } from '../store'
import { CAT_CONTA } from '../lib/constants'
import { addM, br, diaMes, formData, hoje, mesAtual, num, uid } from '../lib/format'
import Divisao, { lerDivisao } from './Divisao'

export function ContaForm({ close }) {
  const { update, toast } = useStore()
  const [valor, setValor] = useState(''), [dv, setDv] = useState(null)
  const salvar = e => {
    const d = formData(e), { div, erro } = lerDivisao(dv, num(d.valor))
    if (erro) return toast(erro)
    const c = { id: uid(), desc: d.desc, valor: num(d.valor), tipo: d.tipo, cat: d.cat, pagos: {}, ...(div && { div }) }
    if (d.tipo === 'fixa') { c.dia = +d.venc.slice(8); c.inicio = d.venc.slice(0, 7) } else c.data = d.venc
    update(s => { s.contas.push(c) }); toast('Conta adicionada'); close()
  }
  return (
    <form className="f" onSubmit={salvar}>
      <label className="full">Descrição<input name="desc" placeholder="aluguel, internet, celular…" required autoFocus /></label>
      <label>Valor<input name="valor" inputMode="decimal" placeholder="0,00" required value={valor} onChange={e => setValor(e.target.value)} /></label>
      <label>Vencimento<input type="date" name="venc" defaultValue={hoje()} required /></label>
      <label>Repete?<select name="tipo"><option value="fixa">Todo mês</option><option value="unica">Só uma vez</option></select></label>
      <label>Categoria<select name="cat">{CAT_CONTA.map(c => <option key={c}>{c}</option>)}</select></label>
      <Divisao value={dv} onChange={setDv} total={num(valor)} />
      <button className="b full">Adicionar conta</button>
      <small className="mut full">Conta que muda de valor (luz, água)? Cadastre como fixa e ajuste no lápis a cada mês.</small>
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
    const n = Math.max(1, parseInt(d.parcelas) || 1), m0 = d.venc.slice(0, 7), dia = +d.venc.slice(8), grupo = uid()
    update(s => {
      for (let i = 0; i < n; i++) s.contas.push({ id: uid(), grupo, desc: n > 1 ? `${d.desc} (${i + 1}/${n})` : d.desc, valor: v, tipo: 'unica', cat: d.cat, data: diaMes(addM(m0, i), dia), pagos: {}, ...(div && { div }) })
    })
    toast(n > 1 ? `${n} parcelas lançadas` : 'Conta futura lançada'); close()
  }
  return (
    <form className="f" onSubmit={salvar}>
      <label className="full">Descrição<input name="desc" defaultValue={c?.desc || ''} placeholder="IPVA, seguro, matrícula…" required autoFocus /></label>
      <label>{c ? 'Valor' : 'Valor de cada parcela'}<input name="valor" inputMode="decimal" value={valor} onChange={e => setValor(e.target.value)} placeholder="0,00" required /></label>
      {!c && <label>Parcelas<input name="parcelas" type="number" min="1" max="480" defaultValue="1" /></label>}
      <label>{c ? 'Vencimento' : 'Primeiro vencimento'}<input type="date" name="venc" defaultValue={c ? (c.vencOriginal || c.data) : `${addM(mesAtual(), 1)}-10`} required /></label>
      <label className={c ? '' : 'full'}>Categoria<select name="cat" defaultValue={c?.cat}>{CAT_CONTA.map(k => <option key={k}>{k}</option>)}</select></label>
      {!c && <Divisao value={dv} onChange={setDv} total={num(valor)} />}
      <button className="b full">{c ? 'Salvar' : 'Lançar conta futura'}</button>
    </form>
  )
}
const contaPagaRasc = x => x.pagos[x.data.slice(0, 7)] != null

/** Renomeia / troca a categoria de todas as parcelas de uma série. */
export function SerieForm({ ids, nome, cat, close }) {
  const { update, toast } = useStore()
  const salvar = e => {
    const d = formData(e), grupo = uid()
    update(s => {
      s.contas.filter(x => ids.includes(x.id)).forEach(x => {
        const sufixo = x.desc.slice(x.desc.replace(/\s*\(\d+\/\d+\)$/, '').length)
        x.desc = d.nome + sufixo; x.cat = d.cat; x.grupo ||= grupo
      })
    })
    toast('Série atualizada'); close()
  }
  return (
    <form className="f" onSubmit={salvar}>
      <label className="full">Nome<input name="nome" defaultValue={nome} required autoFocus /></label>
      <label className="full">Categoria<select name="cat" defaultValue={cat}>{CAT_CONTA.map(k => <option key={k}>{k}</option>)}</select></label>
      <button className="b full">Salvar</button>
      <small className="mut full">Vale para todas as {ids.length} parcelas. Pra mudar valor ou data de uma parcela, use o lápis dela.</small>
    </form>
  )
}

export function EmprestimoForm({ close }) {
  const { update, toast } = useStore()
  const salvar = e => {
    const d = formData(e)
    const total = parseInt(d.total) || 1, pagas = Math.min(parseInt(d.pagas) || 0, total - 1)
    update(s => { s.emprestimos.push({ id: uid(), nome: d.nome, parcela: num(d.parcela), total, pagasAntes: pagas, inicio: d.venc.slice(0, 7), dia: +d.venc.slice(8), pagos: {} }) })
    toast('Empréstimo adicionado'); close()
  }
  return (
    <form className="f" onSubmit={salvar}>
      <label className="full">Nome<input name="nome" placeholder="consignado, banco X…" required autoFocus /></label>
      <label>Valor da parcela<input name="parcela" inputMode="decimal" placeholder="0,00" required /></label>
      <label>Total de parcelas<input name="total" type="number" min="1" required /></label>
      <label>Já paguei quantas?<input name="pagas" type="number" min="0" defaultValue="0" /></label>
      <label>Próxima parcela vence<input type="date" name="venc" defaultValue={hoje()} required /></label>
      <button className="b full">Adicionar empréstimo</button>
      <small className="mut full">As parcelas aparecem sozinhas nas contas de cada mês.</small>
    </form>
  )
}
