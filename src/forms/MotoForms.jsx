import { useStore } from '../store'
import { formData, num, uid } from '../lib/format'

export function KmForm({ close }) {
  const { S, update, toast } = useStore()
  const salvar = e => {
    const v = num(formData(e).km); if (!v) return toast('Informe o km')
    const primeiro = !S.moto.km && S.moto.itens.every(i => !i.ultimo)
    update(s => { s.moto.km = v; if (primeiro) s.moto.itens.forEach(i => { i.ultimo = v }) })
    toast(primeiro ? 'Considerei tudo em dia agora. Ajuste pelo lápis' : 'Km atualizado'); close()
  }
  return (
    <form className="f" onSubmit={salvar}>
      <label className="full">Km atual do painel<input name="km" inputMode="numeric" className="money" placeholder={String(S.moto.km || 0)} autoFocus /></label>
      <button className="b full">Atualizar</button>
    </form>
  )
}

export function MotoItemForm({ close }) {
  const { update } = useStore()
  const salvar = e => {
    const d = formData(e)
    update(s => { s.moto.itens.push({ id: uid(), nome: d.nome, intervalo: num(d.intervalo), ultimo: s.moto.km, custo: num(d.custo) }) }); close()
  }
  return (
    <form className="f" onSubmit={salvar}>
      <label className="full">Item<input name="nome" placeholder="filtro de ar, vela…" required autoFocus /></label>
      <label>A cada (km)<input name="intervalo" inputMode="numeric" required /></label>
      <label>Custo médio<input name="custo" inputMode="decimal" placeholder="0,00" /></label>
      <button className="b full">Adicionar</button>
    </form>
  )
}
