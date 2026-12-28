import { useState } from 'react'
import { useStore } from '../store'
import { mesFatura } from '../lib/calc'
import { CAT_GASTO, TIPO_ENT } from '../lib/constants'
import { br, formData, hoje, nomeMes, num, uid } from '../lib/format'
import Divisao, { lerDivisao } from './Divisao'

export function EntradaForm({ close }) {
  const { S, update, toast } = useStore()
  const [tipo, setTipo] = useState('salario')
  const salvar = e => {
    const d = formData(e), v = num(d.valor)
    if (!v) return toast('Informe o valor')
    update(s => { s.entradas.push({ id: uid(), tipo: d.tipo, desc: d.desc || TIPO_ENT[d.tipo], valor: v, data: d.data || hoje() }) })
    toast('Entrada lançada'); close()
  }
  return (
    <form className="f" onSubmit={salvar}>
      <div className="full chips">
        {['salario', 'extra', 'outro'].map(k => (
          <label key={k} className={'chip-opt' + (tipo === k ? ' on' : '')}>
            <input type="radio" name="tipo" value={k} checked={tipo === k} onChange={() => setTipo(k)} />{k === 'extra' ? 'Extra' : TIPO_ENT[k]}
          </label>
        ))}
      </div>
      <label className="full">Valor<input key={tipo} name="valor" inputMode="decimal" placeholder="0,00" className="money" autoFocus defaultValue={tipo === 'salario' ? br(S.config.salario) : ''} /></label>
      <label>Descrição<input name="desc" placeholder={tipo === 'extra' ? 'freela, venda…' : 'opcional'} /></label>
      <label>Data<input type="date" name="data" defaultValue={hoje()} /></label>
      <button className="b full">Lançar entrada</button>
    </form>
  )
}

export function GastoForm({ close }) {
  const { S, update, toast } = useStore()
  const [pag, setPag] = useState('')
  const [valor, setValor] = useState(''), [dv, setDv] = useState(null)
  const salvar = e => {
    const d = formData(e), v = num(d.valor)
    if (!v) return toast('Informe o valor')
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
      <label className="full">Descrição<input name="desc" placeholder="mercado, lanche, gasolina…" /></label>
      <label>Categoria<select name="cat">{CAT_GASTO.map(c => <option key={c}>{c}</option>)}</select></label>
      <label>Data<input type="date" name="data" defaultValue={hoje()} /></label>
      <label className={pag ? '' : 'full'}>Pagou com<select name="pag" value={pag} onChange={e => setPag(e.target.value)}>
        <option value="">Dinheiro / Pix / Débito</option>
        {S.cartoes.map(c => <option key={c.id} value={c.id}>Cartão {c.nome}</option>)}
      </select></label>
      {pag && <label>Parcelas<input name="parcelas" type="number" min="1" max="24" defaultValue="1" /></label>}
      <Divisao value={dv} onChange={setDv} total={num(valor)} />
      <button className="b full">Lançar gasto</button>
    </form>
  )
}
