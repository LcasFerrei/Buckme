import { useState } from 'react'
import { useStore } from '../store'
import Icon from '../components/Icon'
import { useDialog } from '../components/Dialog'
import { Empty, IconBtn } from '../components/ui'
import { descontoAntec, parcelasEmp } from '../lib/calc'
import { dBR, hoje, R } from '../lib/format'

/** Todas as parcelas de um empréstimo: marca as que pagou (qualquer uma, até a última) e avisa quanto foi. */
export default function ParcelasEmp({ id, open }) {
  const { S, update } = useStore()
  const dlg = useDialog()
  const e = S.emprestimos.find(x => x.id === id)
  const [ver, setVer] = useState('fim'), [sel, setSel] = useState([])
  const todas = parcelasEmp(e), abertas = todas.filter(x => x.status === 'aberta'), pagas = todas.filter(x => x.status !== 'aberta')
  const lista = ver === 'pagas' ? [...pagas].reverse() : ver === 'fim' ? [...abertas].reverse() : abertas
  const economia = (e.antec || []).reduce((t, a) => t + descontoAntec(e, a), 0)
  const marcar = p => setSel(sel.includes(p) ? sel.filter(x => x !== p) : [...sel, p])

  const desfazer = async x => {
    const n = x.antec?.parcelas.length || 1
    if (!await dlg.confirmar({ titulo: 'Desfazer este pagamento?', texto: n > 1 ? `As ${n} parcelas pagas juntas voltam a ficar em aberto.` : `A parcela ${x.p} volta a ficar em aberto.`, ok: 'Desfazer', icone: 'alert' })) return
    update(s => {
      const y = s.emprestimos.find(y => y.id === id)
      if (x.antec) y.antec = y.antec.filter(a => a.id !== x.antec.id); else delete y.pagos[x.m]
    })
  }

  return <div className="parcelas">
    <p className="mut">{pagas.length} de {e.total} pagas · faltam {R(abertas.length * e.parcela)}{economia > 0.005 && <> · <span className="meta-cor">você já economizou {R(economia)}</span></>}</p>
    <div className="chips">
      {[['fim', 'Últimas primeiro'], ['prox', 'Próximas primeiro'], ['pagas', `Pagas (${pagas.length})`]].map(([k, l]) => (
        <button type="button" key={k} className={'chip-opt' + (ver === k ? ' on' : '')} aria-pressed={ver === k} onClick={() => setVer(k)}>{l}</button>
      ))}
    </div>
    {ver !== 'pagas' && abertas.length > 0 && <small className="mut">Toque nas parcelas que você pagou.</small>}

    {lista.length ? lista.map(x => x.status === 'aberta' ? (
      <button type="button" className="row parc" key={x.p} aria-pressed={sel.includes(x.p)} onClick={() => marcar(x.p)}>
        <span className={'chk' + (sel.includes(x.p) ? ' on' : '')}>{sel.includes(x.p) && <Icon n="check" s={14} />}</span>
        <span className="grow"><span>Parcela {x.p} de {e.total}{x.p === e.total && ' · última'}</span><small className={x.data < hoje() ? 'neg' : ''}>{x.data < hoje() ? 'venceu' : 'vence'} em {dBR(x.data)}</small></span>
        <b>{R(e.parcela)}</b>
      </button>
    ) : (
      <div className="row" key={x.p}>
        <span className="chk on"><Icon n="check" s={14} /></span>
        <div className="grow"><div>Parcela {x.p} de {e.total}</div>
          <small>{x.status === 'antes' ? 'paga antes de lançar no app' : x.antec ? `paga adiantada em ${dBR(x.antec.data)}${x.antec.parcelas.length > 1 ? `, junto com mais ${x.antec.parcelas.length - 1}` : ''}` : `paga · vencia em ${dBR(x.data)}`}</small>
          {x.valor < e.parcela - 0.005 && <small className="nota">desconto de {R(e.parcela - x.valor)}</small>}</div>
        <b className="mut">{R(x.valor)}</b>
        {x.status !== 'antes' && <IconBtn n="x" title="Desfazer pagamento" onClick={() => desfazer(x)} />}
      </div>
    )) : <Empty>{ver === 'pagas' ? 'Nenhuma parcela paga ainda' : 'Empréstimo quitado!'}</Empty>}

    {sel.length > 0 && ver !== 'pagas' && <div className="sheet-foot parc-foot">
      <button className="b full-w" onClick={() => open('antecipar', { e, ps: [...sel].sort((a, b) => a - b) })}>Paguei {sel.length === 1 ? `a parcela ${sel[0]}` : `estas ${sel.length} parcelas`} · {R(sel.length * e.parcela)}</button>
    </div>}
  </div>
}
