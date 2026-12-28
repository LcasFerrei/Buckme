import { useState } from 'react'
import { useStore } from '../store'
import { fatura, pagarFatura, restoFatura } from '../lib/calc'
import { addM, br, nomeMes, num, R } from '../lib/format'

const mesNome = m => nomeMes(m).split(' ')[0].toLowerCase()

/** Pagamento da fatura do mês `m`: inteira, uma parte, ou uma parte com o resto parcelado. */
export default function PagarFatura({ cartaoId, m, close }) {
  const { S, update, toast } = useStore()
  const c = S.cartoes.find(x => x.id === cartaoId)
  const total = Math.round(fatura(S, c.id, m) * 100) / 100
  const [modo, setModo] = useState('tudo')
  const [f, setF] = useState({ pago: '', parcelas: '', parcela: '', fora: '', juros: br(c.juros) })
  const set = k => e => setF({ ...f, [k]: e.target.value })

  const pg = { modo, pago: num(f.pago), parcelas: parseInt(f.parcelas) || 0, parcela: num(f.parcela), fora: num(f.fora), juros: num(f.juros) }
  const r = restoFatura(total, pg), prox = mesNome(addM(m, 1))

  const salvar = e => {
    e.preventDefault()
    if (modo !== 'tudo') {
      if (f.pago.trim() === '' || pg.pago < 0 || (modo === 'parte' && !pg.pago)) return toast('Informe quanto você pagou')
      if (pg.pago >= total) return toast('Esse valor paga a fatura toda: use “Valor integral”')
    }
    if (modo === 'parcelado') {
      if (!pg.parcelas || !(pg.parcela > 0)) return toast('Informe as parcelas e o valor de cada uma')
      if (pg.fora > r.resto + 0.005) return toast('O que ficou fora passa do valor que faltou pagar')
      if (pg.parcelas * pg.parcela < r.resto - pg.fora - 1) return toast('As parcelas somam menos do que faltou pagar')
    }
    update(s => pagarFatura(s, c.id, m, pg))
    toast(modo === 'tudo' ? 'Fatura paga' : modo === 'parte' ? `O resto foi pra fatura de ${prox}` : `${pg.parcelas}x lançadas a partir de ${prox}`); close()
  }

  return (
    <form className="f" onSubmit={salvar}>
      <div className="full"><b>{c.nome}</b><br /><small className="mut">fatura de {nomeMes(m)} · {R(total)}</small></div>
      <div className="full chips">
        {[['tudo', 'Valor integral'], ['parte', 'Só uma parte'], ['parcelado', 'Parcelei o resto']].map(([k, l]) => (
          <button type="button" key={k} className={'chip-opt' + (modo === k ? ' on' : '')} aria-pressed={modo === k} onClick={() => setModo(k)}>{l}</button>
        ))}
      </div>

      {modo !== 'tudo' && <label className="full">{modo === 'parte' ? 'Quanto você pagou' : 'Quanto pagou de entrada'}
        <input name="pago" inputMode="decimal" className="money" placeholder="0,00" value={f.pago} onChange={set('pago')} autoFocus /></label>}
      {modo === 'parcelado' && <>
        <label>Em quantas vezes<input name="parcelas" type="number" min="1" max="48" placeholder="10" value={f.parcelas} onChange={set('parcelas')} /></label>
        <label>Valor de cada parcela<input name="parcela" inputMode="decimal" placeholder="0,00" value={f.parcela} onChange={set('parcela')} /></label>
        <label className="full">Ficou algum valor fora do parcelamento?<input name="fora" inputMode="decimal" placeholder="0,00 (vai pra próxima fatura)" value={f.fora} onChange={set('fora')} /></label>
      </>}
      {(modo === 'parte' || pg.fora > 0) && <label className="full">Juros do rotativo, % ao mês<input name="juros" inputMode="decimal" placeholder="está na fatura, ex.: 17,99" value={f.juros} onChange={set('juros')} /></label>}

      {modo !== 'tudo' && pg.pago < total && f.pago.trim() !== '' && <div className="full pv-conta" style={{ margin: 0 }}>
        <div><span>Faltou pagar</span><b>{R(r.resto)}</b></div>
        {r.rotativo > 0 && <div><span>Vai pra fatura de {prox}</span><b>{R(r.rotativo)}</b></div>}
        {modo === 'parcelado' && pg.parcelas > 0 && pg.parcela > 0 && <div><span>Parcelas a partir de {prox}</span><b>{pg.parcelas}x {R(pg.parcela)}</b></div>}
        {r.custo > 0.005 && <div className="tot"><span>Custo dos juros</span><b className="neg">{R(r.custo)}</b></div>}
      </div>}

      <button className="b full">{modo === 'tudo' ? `Paguei ${R(total)}` : 'Registrar pagamento'}</button>
      {modo !== 'tudo' && <small className="mut full">Sai do caixa só o que você pagou. {modo === 'parte' || pg.fora > 0 ? 'Os juros são uma estimativa, sem IOF: confira quando a próxima fatura chegar.' : 'As parcelas entram sozinhas nas próximas faturas.'}</small>}
    </form>
  )
}
