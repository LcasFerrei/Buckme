import { useState } from 'react'
import { useStore } from '../store'
import Icon from './Icon'
import Pizza, { fatias } from './Pizza'
import { useSheet } from './Sheet'
import { Bar, Card, Empty, IconBtn } from './ui'
import { gastosPorCategoria } from '../lib/calc'
import { dBR, nomeMes, R } from '../lib/format'

const PREF = 'buckme_grafico' // só neste aparelho

/** Barras ou pizza por categoria: compras no cartão + gastos do dia a dia do mês. Tocar abre a lista do que entrou. */
export default function GastosCategoria({ mes }) {
  const { S } = useStore()
  const { open } = useSheet()
  const [cat, setCat] = useState(null), [pizza, setPizza] = useState(() => localStorage.getItem(PREF) === 'pizza')
  const trocar = () => { localStorage.setItem(PREF, pizza ? 'barras' : 'pizza'); setPizza(!pizza) }
  const cats = gastosPorCategoria(S, mes), total = cats.reduce((t, c) => t + c.valor, 0), fs = fatias(cats)
  const editar = x => open(x.cartao ? 'compra' : 'gasto', { x: S[x.cartao ? 'compras' : 'gastos'].find(y => y.id === x.id) })

  return (
    <Card title={`Onde gastei em ${nomeMes(mes).split(' ')[0].toLowerCase()}`} icon="list" className="gcat"
      action={cats.length ? { label: pizza ? 'Ver em barras' : 'Ver em pizza', icon: pizza ? 'barras' : 'pizza', onClick: trocar } : null}>
      {!cats.length ? <Empty>Nenhum gasto lançado neste mês</Empty> : <>
        <div className="gcat-tot">{!pizza && <b>{R(total)}</b>}<small className="mut">cartão + gastos do dia a dia, sem as contas fixas</small></div>
        <div className={pizza ? 'gcat-pizza' : ''}>
        {pizza && <Pizza fs={fs} total={total} sel={cat} onSel={c => setCat(cat === c ? null : c)} />}
        <div>
        {cats.map(c => <div key={c.cat}>
          <button className="hb" aria-expanded={cat === c.cat} onClick={() => setCat(cat === c.cat ? null : c.cat)}>
            <span>{pizza && <i style={{ background: fs.find(f => f.cats.includes(c.cat)).cor }} />}{c.cat} <Icon n="chevDown" s={14} /></span><b>{R(c.valor)} <small className="mut">{Math.round(c.valor / total * 100)}%</small></b>
            {!pizza && <Bar p={c.valor / cats[0].valor} color="var(--ac)" />}
          </button>
          {cat === c.cat && <div className="gcat-itens">
            {c.itens.map(x => <div className="row" key={x.id}>
              <div className="grow"><div>{x.desc || c.cat}</div><small>{dBR(x.data)}{x.cartao ? ` · ${S.cartoes.find(k => k.id === x.cartao)?.nome || 'cartão'}` : ''}</small></div>
              <b>{R(x.valor)}</b><IconBtn n="edit" title="Editar" onClick={() => editar(x)} />
            </div>)}
          </div>}
        </div>)}
        </div>
        </div>
      </>}
    </Card>
  )
}
