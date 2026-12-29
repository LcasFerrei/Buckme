import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store'
import Icon from '../components/Icon'
import { useDialog } from '../components/Dialog'
import CreditCard, { CardFields, CorPicker } from '../components/CreditCard'
import { bancoDo, CORES_BANCO } from '../lib/bancos'
import { fatura1, lerCartao, mesFatura } from '../lib/calc'
import { CAT_GASTO } from '../lib/constants'
import { br, formData, hoje, nomeMes, num, uid } from '../lib/format'
import Divisao, { lerDivisao } from './Divisao'

/** Novo cartão ou edição (quando recebe `c`). */
export function CartaoForm({ c, onDeleted, close }) {
  const { update, toast } = useStore()
  const dlg = useDialog()
  const form = useRef(null)
  const [rasc, setRasc] = useState(null) // campos do jeito que estão agora, pra prévia
  const [nome, setNome] = useState(c?.nome || '')
  const [banco, setBanco] = useState(c?.banco || '')
  const [bandeira, setBandeira] = useState(c?.bandeira || '')
  const [cor, setCor] = useState(c?.cor || 'roxo')
  const [corEscolhida, setCorEscolhida] = useState(!!c) // na edição a cor já foi escolhida
  const b = bancoDo({ nome, banco })
  // cartão novo: enquanto a pessoa não escolher uma cor, usa a 1ª do banco reconhecido
  useEffect(() => {
    if (corEscolhida) return
    const v = b && CORES_BANCO[b.id]?.[0]
    setCor(v ? `${b.id}:${v.id}` : 'roxo')
  }, [b?.id, corEscolhida])
  useEffect(() => { ler() }, [cor, nome, banco, bandeira])
  const ler = () => form.current && setRasc(Object.fromEntries(new FormData(form.current)))
  useEffect(ler, [])
  // a prévia passa pelo mesmo lerCartao do salvar: o que aparece é o que vai ficar salvo
  const previa = rasc ? lerCartao(rasc, { ...(c || {}), id: c?.id || '__previa', pagos: c?.pagos || {} }) : c || { id: '__previa', nome: 'Novo cartão', cor: 'roxo', venc: 10, fech: 3, pagos: {} }
  if (previa && !previa.nome) previa.nome = 'Novo cartão'

  const salvar = e => {
    const d = formData(e)
    if (c) { update(s => { lerCartao(d, s.cartoes.find(x => x.id === c.id)) }); toast('Cartão atualizado') }
    else { update(s => { s.cartoes.push(lerCartao(d, { id: uid(), pagos: {} })) }); toast('Cartão adicionado') }
    close()
  }
  const excluir = async () => {
    if (!await dlg.confirmar({ titulo: 'Excluir cartão?', texto: `O cartão ${c.nome} e todas as compras dele serão apagados.`, ok: 'Excluir', perigo: true, icone: 'trash' })) return
    update(s => { s.cartoes = s.cartoes.filter(x => x.id !== c.id); s.compras = s.compras.filter(x => x.cartao !== c.id) })
    close(); onDeleted?.()
  }
  return (
    <form className="cartao-form" ref={form} onSubmit={salvar} onChange={ler} onInput={ler}>
      <div className="cf-prev">
        <CreditCard c={previa} />
        <small>Prévia · é assim que o cartão vai ficar</small>
        <CorPicker b={b} cor={cor} setCor={v => { setCor(v); setCorEscolhida(true) }} />
      </div>
      <div className="f cf-campos">
        <CardFields c={c} nome={nome} setNome={setNome} banco={banco} setBanco={setBanco} bandeira={bandeira} setBandeira={setBandeira} />
        <button className="b full">{c ? 'Salvar' : 'Adicionar cartão'}</button>
        {c ? <button type="button" className="s full danger" onClick={excluir}><Icon n="trash" s={15} /> Excluir cartão</button>
          : <small className="mut full">Não sabe o dia que fecha? Deixe em branco que eu considero 7 dias antes do vencimento.</small>}
      </div>
    </form>
  )
}

/** Nova compra, ou edição quando recebe `x` (a divisão continua no botão próprio). */
export function CompraForm({ cartaoId, x, close }) {
  const { S, update, toast } = useStore()
  const [valor, setValor] = useState(x ? br(x.valor.toFixed(2)) : ''), [dv, setDv] = useState(null)
  const salvar = e => {
    const d = formData(e), v = num(d.valor)
    if (!v) return toast('Informe o valor')
    if (x) {
      const novo = { cartao: d.cartao, desc: d.desc, valor: v, cat: d.cat, parcelas: Math.max(1, parseInt(d.parcelas) || 1), data: d.data || x.data }
      const c = S.cartoes.find(y => y.id === novo.cartao), mudou = novo.data !== x.data || novo.cartao !== x.cartao
      // `fat` fixava a fatura da data e do cartão antigos
      update(s => { const y = s.compras.find(y => y.id === x.id); Object.assign(y, novo); if (mudou) delete y.fat })
      toast('Compra atualizada: fatura de ' + nomeMes(mudou ? mesFatura(c, novo.data) : fatura1(c, x))); return close()
    }
    const { div, erro } = lerDivisao(dv, v)
    if (erro) return toast(erro)
    const c = S.cartoes.find(x => x.id === (cartaoId || d.cartao)), data = d.data || hoje()
    update(s => { s.compras.push({ id: uid(), cartao: c.id, desc: d.desc, valor: v, cat: d.cat || 'Outros', parcelas: Math.max(1, parseInt(d.parcelas) || 1), data, ...(div && { div }) }) })
    toast('Cai na fatura de ' + nomeMes(mesFatura(c, data))); close()
  }
  return (
    <form className="f" onSubmit={salvar}>
      {!cartaoId && <label className="full">Cartão<select name="cartao" defaultValue={x?.cartao}>{S.cartoes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>}
      <label className="full">Valor total<input name="valor" inputMode="decimal" placeholder="0,00" className="money" required autoFocus value={valor} onChange={e => setValor(e.target.value)} /></label>
      <label className="full">Descrição<input name="desc" defaultValue={x?.desc} placeholder="tênis, peça da moto…" required /></label>
      <label>Parcelas<input name="parcelas" type="number" min="1" max="48" defaultValue={x?.parcelas || 1} /></label>
      <label>Categoria<select name="cat" defaultValue={x?.cat}>{CAT_GASTO.map(k => <option key={k}>{k}</option>)}</select></label>
      <label className="full">Data da compra<input type="date" name="data" defaultValue={x?.data || hoje()} /></label>
      {!x && <Divisao value={dv} onChange={setDv} total={num(valor)} />}
      <button className="b full">{x ? 'Salvar' : 'Lançar compra'}</button>
    </form>
  )
}
