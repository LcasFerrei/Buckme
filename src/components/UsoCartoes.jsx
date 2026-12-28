import { useState } from 'react'
import { useStore } from '../store'
import { Card } from './ui'
import { faturaAtual, usoCartoes } from '../lib/calc'
import { mesSo, nomeMes, R, Rk } from '../lib/format'
import { CORES_GRAFICO } from '../lib/constants'

const W = 360, H = 180, TOPO = 24, BASE = 146

/** Barras empilhadas: quanto vem na fatura de cada mês, com um pedaço por cartão. Tocar no mês mostra os valores. */
export default function UsoCartoes({ onOpen }) {
  const { S } = useStore()
  const { meses, max } = usoCartoes(S)
  const [mes, setMes] = useState(() => S.cartoes.map(c => faturaAtual(c, S)).sort()[0])
  const [tip, setTip] = useState(null)
  if (!meses.length) return null
  const sel = meses.find(x => x.m === mes) || meses[0]
  const slot = W / meses.length, bw = Math.min(20, slot * .55)
  const cor = i => CORES_GRAFICO[i] || '#8f83ad'

  return (
    <Card title="Uso dos cartões por mês" icon="card" className="uso">
      <small className="mut">Quanto vem na fatura de cada mês, já com as parcelas. Toque num mês.</small>
      <div className="uso-corpo">
      <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Uso dos cartões por mês" className="chart-svg">
        <line x1="0" x2={W} y1={BASE + .5} y2={BASE + .5} stroke="#3d2a6b" />
        {meses.map(({ m, valores, total }, i) => {
          const x = i * slot + (slot - bw) / 2, on = m === sel.m
          const partes = valores.map((v, j) => ({ v, j })).filter(p => p.v > 0)
          let y = BASE
          return (
            <g key={m} role="button" tabIndex="0" aria-pressed={on} aria-label={`${nomeMes(m)}: ${R(total)}`} className="uso-mes"
              onClick={() => setMes(m)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setMes(m) } }}
              onMouseMove={e => setTip({ x: e.clientX, y: e.clientY, m, total, partes })} onMouseLeave={() => setTip(null)}>
              <rect x={i * slot + 1} y="2" width={slot - 2} height={H - 4} rx="8" fill={on ? 'rgba(139,61,255,.2)' : 'transparent'} />
              {partes.map(({ v, j }, k) => {
                const cheia = v / max * (BASE - TOPO), fim = k === partes.length - 1, h = Math.max(1, cheia - (fim ? 0 : 2)), r = fim ? Math.min(4, h) : 0, yb = y, yt = y - h
                y -= cheia
                return <path key={j} fill={cor(j)} d={`M${x},${yb}V${yt + r}Q${x},${yt} ${x + r},${yt}H${x + bw - r}Q${x + bw},${yt} ${x + bw},${yt + r}V${yb}Z`} />
              })}
              {on && <text x={Math.max(24, Math.min(W - 24, x + bw / 2))} y={y - 7} textAnchor="middle" fill="#f7f2ff" fontSize="11" fontWeight="700">{Rk(total)}</text>}
              <text x={x + bw / 2} y={H - 14} textAnchor="middle" fill={on ? '#f7f2ff' : '#a796c9'} fontSize="11" fontWeight={on ? 700 : 500}>{mesSo(m)}</text>
            </g>
          )
        })}
      </svg>
      <div>
      <div className="uso-tot"><span>{nomeMes(sel.m)}</span><b>{R(sel.total)}</b></div>
      {S.cartoes.map((c, i) => (
        <button className="row link uso-cartao" key={c.id} onClick={() => onOpen(c.id)}>
          <i style={{ background: cor(i) }} /><span className="grow">{c.nome}</span><b>{R(sel.valores[i])}</b>
        </button>
      ))}
      </div>
      </div>
      {tip && <div className="tip" style={{ left: Math.max(8, Math.min(window.innerWidth - 230, tip.x + 12)), top: Math.max(8, tip.y - 60) }}>
        {nomeMes(tip.m)} · {R(tip.total)}
        {tip.partes.map(({ v, j }) => <div key={j}><i style={{ background: cor(j) }} />{S.cartoes[j].nome}: {R(v)}</div>)}
      </div>}
    </Card>
  )
}
