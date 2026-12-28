import { useState } from 'react'
import { useStore } from '../store'
import Icon from './Icon'
import { useSheet } from './Sheet'
import { Bar, Card, Empty, IconBtn } from './ui'
import { gastosPorCategoria } from '../lib/calc'
import { dBR, nomeMes, R } from '../lib/format'

/** Barras por categoria: compras no cartão + gastos do dia a dia do mês. Tocar abre a lista do que entrou. */
export default function GastosCategoria({ mes }) {
  const { S } = useStore()
  const { open } = useSheet()
  const [cat, setCat] = useState(null)
  const cats = gastosPorCategoria(S, mes), total = cats.reduce((t, c) => t + c.valor, 0)
  const editar = x => open(x.cartao ? 'compra' : 'gasto', { x: S[x.cartao ? 'compras' : 'gastos'].find(y => y.id === x.id) })

  return (
    <Card title={`Onde gastei em ${nomeMes(mes).split(' ')[0].toLowerCase()}`} icon="list" className="gcat">
      {!cats.length ? <Empty>Nenhum gasto lançado neste mês</Empty> : <>
        <div className="gcat-tot"><b>{R(total)}</b><small className="mut">cartão + gastos do dia a dia, sem as contas fixas</small></div>
        {cats.map(c => <div key={c.cat}>
          <button className="hb" aria-expanded={cat === c.cat} onClick={() => setCat(cat === c.cat ? null : c.cat)}>
            <span>{c.cat} <Icon n="chevDown" s={14} /></span><b>{R(c.valor)} <small className="mut">{Math.round(c.valor / total * 100)}%</small></b>
            <Bar p={c.valor / cats[0].valor} color="var(--ac)" />
          </button>
          {cat === c.cat && <div className="gcat-itens">
            {c.itens.map(x => <div className="row" key={x.id}>
              <div className="grow"><div>{x.desc || c.cat}</div><small>{dBR(x.data)}{x.cartao ? ` · ${S.cartoes.find(k => k.id === x.cartao)?.nome || 'cartão'}` : ''}</small></div>
              <b>{R(x.valor)}</b><IconBtn n="edit" title="Editar" onClick={() => editar(x)} />
            </div>)}
          </div>}
        </div>)}
      </>}
    </Card>
  )
}
