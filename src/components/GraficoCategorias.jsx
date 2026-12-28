import { useState } from 'react'
import Icon from './Icon'
import Pizza, { fatias } from './Pizza'
import { Bar, Card, Empty } from './ui'
import { R } from '../lib/format'

const PREF = 'buckme_grafico' // só neste aparelho

/** Barras ou pizza. `cats`: [{ cat, valor, itens }], do maior pro menor. Tocar numa abre os itens, desenhados por `item`. */
export default function GraficoCategorias({ titulo, nota, vazio, cats, item, className = '' }) {
  const [cat, setCat] = useState(null), [pizza, setPizza] = useState(() => localStorage.getItem(PREF) === 'pizza')
  const trocar = () => { localStorage.setItem(PREF, pizza ? 'barras' : 'pizza'); setPizza(!pizza) }
  const total = cats.reduce((t, c) => t + c.valor, 0), fs = fatias(cats)

  return (
    <Card title={titulo} icon="list" className={'gcat ' + className}
      action={cats.length ? { label: pizza ? 'Ver em barras' : 'Ver em pizza', icon: pizza ? 'barras' : 'pizza', onClick: trocar } : null}>
      {!cats.length ? <Empty>{vazio}</Empty> : <>
        <div className="gcat-tot">{!pizza && <b>{R(total)}</b>}<small className="mut">{nota}</small></div>
        <div className={pizza ? 'gcat-pizza' : ''}>
          {pizza && <Pizza fs={fs} total={total} sel={cat} onSel={c => setCat(cat === c ? null : c)} />}
          <div>
            {cats.map(c => <div key={c.cat}>
              <button className="hb" aria-expanded={cat === c.cat} onClick={() => setCat(cat === c.cat ? null : c.cat)}>
                <span>{pizza && <i style={{ background: fs.find(f => f.cats.includes(c.cat)).cor }} />}{c.cat} <Icon n="chevDown" s={14} /></span><b>{R(c.valor)} <small className="mut">{Math.round(c.valor / total * 100)}%</small></b>
                {!pizza && <Bar p={c.valor / cats[0].valor} color="var(--ac)" />}
              </button>
              {cat === c.cat && <div className="gcat-itens">{c.itens.map(x => item(x, c))}</div>}
            </div>)}
          </div>
        </div>
      </>}
    </Card>
  )
}
