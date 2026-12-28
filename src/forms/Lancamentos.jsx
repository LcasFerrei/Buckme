import { useState } from 'react'
import { useStore } from '../store'
import { mesEnt, mesFatura } from '../lib/calc'
import { CAT_GASTO, TIPO_ENT } from '../lib/constants'
import { addM, br, formData, hoje, nomeMes, num, uid } from '../lib/format'
import Divisao, { lerDivisao } from './Divisao'

/** Nova entrada, ou edição quando recebe `x`. */
export function EntradaForm({ x, close }) {
  const { S, update, toast } = useStore()
  const [tipo, setTipo] = useState(x?.tipo || 'salario'), [data, setData] = useState(x?.data || hoje), [mesSel, setMesSel] = useState(x ? +(mesEnt(x) > x.data.slice(0, 7)) : null)
  const m0 = (data || hoje()).slice(0, 7), { salarioAntes, diaSalario } = S.config
  // salário que cai no fim do mês já vem marcado pras contas do mês seguinte
  const mes = mesSel ?? (tipo === 'salario' && salarioAntes && +(data || hoje()).slice(8) >= Math.min(diaSalario, 28) - 5 ? 1 : 0)
  const salvar = e => {
    const d = formData(e), v = num(d.valor)
    if (!v) return toast('Informe o valor')
    if (x) {
      update(s => {
        const e = s.entradas.find(y => y.id === x.id)
        Object.assign(e, { tipo, desc: d.desc || TIPO_ENT[tipo], valor: v, data: d.data || x.data })
        if (mes) e.mes = addM(e.data.slice(0, 7), 1); else delete e.mes
      })
      toast('Entrada atualizada'); return close()
    }
    update(s => { s.entradas.push({ id: uid(), tipo: d.tipo, desc: d.desc || TIPO_ENT[d.tipo], valor: v, data: d.data || hoje(), ...(mes && { mes: addM(m0, 1) }) }) })
    toast('Entrada lançada'); close()
  }
  return (
    <form className="f" onSubmit={salvar}>
      {tipo !== 'reembolso' && <div className="full chips">
        {['salario', 'extra', 'outro'].map(k => (
          <label key={k} className={'chip-opt' + (tipo === k ? ' on' : '')}>
            <input type="radio" name="tipo" value={k} checked={tipo === k} onChange={() => setTipo(k)} />{k === 'extra' ? 'Extra' : TIPO_ENT[k]}
          </label>
        ))}
      </div>}
      <label className="full">Valor<input key={x ? 'editar' : tipo} name="valor" inputMode="decimal" placeholder="0,00" className="money" autoFocus defaultValue={x ? br(x.valor.toFixed(2)) : tipo === 'salario' ? br(S.config.salario) : ''} /></label>
      <label>Descrição<input name="desc" defaultValue={x?.desc} placeholder={tipo === 'extra' ? 'freela, venda…' : 'opcional'} /></label>
      <label>Data<input type="date" name="data" value={data} onChange={e => setData(e.target.value)} /></label>
      <label className="full">Usar pra pagar as contas de<select value={mes} onChange={e => setMesSel(+e.target.value)}><option value={0}>{nomeMes(m0)}</option><option value={1}>{nomeMes(addM(m0, 1))}</option></select></label>
      <button className="b full">{x ? 'Salvar' : 'Lançar entrada'}</button>
    </form>
  )
}

/** Novo gasto, ou edição quando recebe `x` (a divisão continua no botão próprio do extrato). */
export function GastoForm({ x, close }) {
  const { S, update, toast } = useStore()
  const [pag, setPag] = useState('')
  const [valor, setValor] = useState(x ? br(x.valor.toFixed(2)) : ''), [dv, setDv] = useState(null)
  const salvar = e => {
    const d = formData(e), v = num(d.valor)
    if (!v) return toast('Informe o valor')
    if (x) {
      update(s => { Object.assign(s.gastos.find(y => y.id === x.id), { desc: d.desc || d.cat, valor: v, cat: d.cat, data: d.data || x.data }) })
      toast('Gasto atualizado'); return close()
    }
    const { div, erro } = lerDivisao(dv, v)
    if (erro) return toast(erro)
    const data = d.data || hoje()
    if (d.pag) {
      const c = S.cartoes.find(x => x.id === d.pag)
      update(s => { s.compras.push({ id: uid(), cartao: c.id, desc: d.desc || d.cat, valor: v, cat: d.cat, parcelas: Math.max(1, parseInt(d.parcelas) || 1), data, ...(div && { div }) }) })
      toast('No cartão: fatura de ' + nomeMes(mesFatura(c, data)))
    } else {
      update(s => { s.gastos.push({ id: uid(), desc: d.desc || d.cat, valor: v, cat: d.cat, data, ...(div && { div }) }) })
      toast('Gasto lançado')
    }
    close()
  }
  return (
    <form className="f" onSubmit={salvar}>
      <label className="full">Valor<input name="valor" inputMode="decimal" placeholder="0,00" className="money" autoFocus value={valor} onChange={e => setValor(e.target.value)} /></label>
      <label className="full">Descrição<input name="desc" defaultValue={x?.desc} placeholder="mercado, lanche, gasolina…" /></label>
      <label>Categoria<select name="cat" defaultValue={x?.cat}>{CAT_GASTO.map(c => <option key={c}>{c}</option>)}</select></label>
      <label>Data<input type="date" name="data" defaultValue={x?.data || hoje()} /></label>
      {!x && <label className={pag ? '' : 'full'}>Pagou com<select name="pag" value={pag} onChange={e => setPag(e.target.value)}>
        <option value="">Dinheiro / Pix / Débito</option>
        {S.cartoes.map(c => <option key={c.id} value={c.id}>Cartão {c.nome}</option>)}
      </select></label>}
      {pag && <label>Parcelas<input name="parcelas" type="number" min="1" max="24" defaultValue="1" /></label>}
      {!x && <Divisao value={dv} onChange={setDv} total={num(valor)} />}
      <button className="b full">{x ? 'Salvar' : 'Lançar gasto'}</button>
    </form>
  )
}
