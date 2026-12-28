import { useStore } from '../store'
import { formData, num, uid } from '../lib/format'

export function ProjetoForm({ close }) {
  const { update, toast } = useStore()
  const salvar = e => {
    const d = formData(e)
    update(s => { s.caixinhas.push({ id: uid(), nome: d.nome, tipo: 'projeto', pct: parseInt(d.pct) || 0, meta: num(d.meta), data: d.data || '', ideias: [] }) })
    toast('Projeto criado'); close()
  }
  return (
    <form className="f" onSubmit={salvar}>
      <label className="full">Nome<input name="nome" placeholder="celular novo, curso…" required autoFocus /></label>
      <label>Meta (R$)<input name="meta" inputMode="decimal" placeholder="0,00" /></label>
      <label>Até quando<input type="date" name="data" /></label>
      <label className="full">% do lucro do Uber pra cá<input name="pct" type="number" min="0" max="100" defaultValue="0" /></label>
      <button className="b full">Criar projeto</button>
      <small className="mut full">Depois ajuste as % das outras caixinhas em Ajustes pra fechar 100%.</small>
    </form>
  )
}

export function IdeiaForm({ cxId, close }) {
  const { update } = useStore()
  const salvar = e => {
    const d = formData(e)
    update(s => { s.caixinhas.find(x => x.id === cxId).ideias.push({ texto: d.texto, custo: num(d.custo) }) }); close()
  }
  return (
    <form className="f" onSubmit={salvar}>
      <label className="full">Ideia<input name="texto" placeholder="passagem, hostel, passeio…" required autoFocus /></label>
      <label className="full">Custo estimado<input name="custo" inputMode="decimal" placeholder="opcional" /></label>
      <button className="b full">Adicionar ideia</button>
    </form>
  )
}
