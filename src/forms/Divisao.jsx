import { useId, useState } from 'react'
import { useStore } from '../store'
import Icon from '../components/Icon'
import { partes } from '../lib/calc'
import { br, mesAtual, num, R, uid } from '../lib/format'

const pessoaVazia = () => ({ id: uid(), nome: '', valor: '' })
const paraDiv = v => ({
  modo: v.modo, eu: v.modo === 'valor' || v.eu,
  pessoas: v.pessoas.filter(p => p.nome.trim()).map(p => ({ id: p.id, nome: p.nome.trim(), ...(v.modo === 'valor' ? { valor: num(p.valor) } : {}) })),
})

/** Confere o que foi preenchido. Devolve { div } (sem div = não dividida) ou { erro }. */
export function lerDivisao(v, total) {
  if (!v) return {}
  const div = paraDiv(v)
  if (!div.pessoas.length) return { erro: 'Diga com quem você divide' }
  if (div.modo === 'valor') {
    if (div.pessoas.some(p => !(p.valor > 0))) return { erro: 'Informe quanto cada pessoa paga' }
    if (div.pessoas.reduce((t, p) => t + p.valor, 0) > total + 0.005) return { erro: 'As partes passam do valor total' }
  }
  return { div }
}

const nomesUsados = S => [...new Set([...S.contas, ...S.compras, ...S.gastos].flatMap(x => x.div?.pessoas.map(p => p.nome) || []))].sort()

/** Campo "dividir com alguém". `value` é null (não divide) ou { modo, eu, pessoas }. */
export default function Divisao({ value: v, onChange, total }) {
  const { S } = useStore()
  const lista = useId()
  const mudaPessoa = (id, campo, x) => onChange({ ...v, pessoas: v.pessoas.map(p => p.id === id ? { ...p, [campo]: x } : p) })
  const ps = v && total > 0 ? partes(paraDiv(v), total) : []
  const outros = ps.reduce((t, p) => t + p.valor, 0)

  return <div className="full divisao">
    <label className="inline"><input type="checkbox" checked={!!v} onChange={e => onChange(e.target.checked ? { modo: 'igual', eu: true, pessoas: [pessoaVazia()] } : null)} />Dividir com alguém</label>
    {v && <>
      <datalist id={lista}>{nomesUsados(S).map(n => <option key={n} value={n} />)}</datalist>
      <div className="chips">
        {[['igual', 'Partes iguais'], ['valor', 'Valor de cada um']].map(([k, l]) => (
          <button type="button" key={k} className={'chip-opt' + (v.modo === k ? ' on' : '')} aria-pressed={v.modo === k} onClick={() => onChange({ ...v, modo: k })}>{l}</button>
        ))}
      </div>
      {v.pessoas.map(p => (
        <div className="div-pessoa" key={p.id}>
          <input list={lista} value={p.nome} onChange={e => mudaPessoa(p.id, 'nome', e.target.value)} placeholder="nome (mãe, João…)" aria-label="Nome da pessoa" />
          {v.modo === 'valor' && <input className="div-valor" inputMode="decimal" value={p.valor} onChange={e => mudaPessoa(p.id, 'valor', e.target.value)} placeholder="0,00" aria-label="Quanto essa pessoa paga" />}
          {v.pessoas.length > 1 && <button type="button" className="x" onClick={() => onChange({ ...v, pessoas: v.pessoas.filter(y => y.id !== p.id) })} aria-label="Tirar pessoa"><Icon n="x" s={16} /></button>}
        </div>
      ))}
      <button type="button" className="add" onClick={() => onChange({ ...v, pessoas: [...v.pessoas, pessoaVazia()] })}><Icon n="plus" s={14} />Outra pessoa</button>
      {v.modo === 'igual' && <label className="inline"><input type="checkbox" checked={v.eu} onChange={e => onChange({ ...v, eu: e.target.checked })} />Eu também pago uma parte</label>}
      {ps.length > 0 && <div className="div-res">
        <span>Sua parte <b>{R(Math.max(0, total - outros))}</b></span>
        <span>Vão te pagar <b className="pos">{R(outros)}</b></span>
      </div>}
    </>}
  </div>
}

/** Divide (ou deixa de dividir) algo que já foi lançado. `col` é 'contas', 'compras' ou 'gastos'. */
export function DividirForm({ col, ids, desc, valor, div, mes, close }) {
  const { update, toast } = useStore()
  const [v, setV] = useState(() => div
    ? { modo: div.modo, eu: div.eu, pessoas: div.pessoas.map(p => ({ ...p, valor: br(p.valor) })) }
    : { modo: 'igual', eu: true, pessoas: [pessoaVazia()] })
  const salvar = e => {
    e.preventDefault()
    const r = lerDivisao(v, valor)
    if (r.erro) return toast(r.erro)
    update(s => s[col].filter(x => ids.includes(x.id)).forEach(x => {
      if (!r.div) delete x.div
      // conta fixa que já existia: só passa a ser cobrada a partir do mês em que foi dividida
      else x.div = { ...r.div, desde: x.div ? x.div.desde : (mes || mesAtual()) }
    }))
    toast(r.div ? 'Divisão salva' : 'Não está mais dividida'); close()
  }
  return (
    <form className="f" onSubmit={salvar}>
      <div className="full"><b>{desc}</b><br /><small className="mut">{R(valor)}{ids.length > 1 && ` em cada uma das ${ids.length} parcelas`}</small></div>
      <Divisao value={v} onChange={setV} total={valor} />
      <button className="b full">Salvar</button>
    </form>
  )
}
