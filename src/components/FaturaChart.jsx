import { useState } from 'react'
import { useStore } from '../store'
import { faturaAtual, statusFatura, valorFatura } from '../lib/calc'
import { addM, mesSo, nomeMes, R, Rk } from '../lib/format'

const COR = { atual: '#8b3dff', paga: '#5b3d8f', futuraBorda: '#c4a1ff', futuraFundo: 'rgba(139,61,255,.12)' }

/** Barras: 5 faturas para trás, a atual e 6 para frente. Toque/clique seleciona o mês. */
export default function FaturaChart({ c, sel, onSel }) {
  const { S } = useStore()
  const [tip, setTip] = useState(null)
  const ab = faturaAtual(c, S)
  const meses = Array.from({ length: 12 }, (_, i) => addM(ab, i - 5))
  const vals = meses.map(m => valorFatura(S, c, m)), max = Math.max(...vals, 1)
  const W = 360, H = 170, top = 24, base = 136, slot = W / meses.length, bw = 16

  return <>
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Valor das faturas por mês" className="chart-svg">
      <line x1="0" x2={W} y1={base + .5} y2={base + .5} stroke="#3d2a6b" />
      {meses.map((m, i) => {
        const x = i * slot + (slot - bw) / 2, h = vals[i] / max * (base - top), y = base - h
        const pago = c.pagos[m] != null, fut = m > ab, isSel = m === sel, r = Math.min(4, h)
        const d = h > .5 ? `M${x},${base}V${y + r}Q${x},${y} ${x + r},${y}H${x + bw - r}Q${x + bw},${y} ${x + bw},${y + r}V${base}Z` : ''
        const st = pago ? 'paga' : fut ? 'futura' : statusFatura(c, m).toLowerCase()
        return (
          <g key={m} onClick={() => onSel(m)} style={{ cursor: 'pointer' }}
            onMouseMove={e => setTip({ x: e.clientX, y: e.clientY, t: `${nomeMes(m)} · ${R(vals[i])} · ${st}` })}
            onMouseLeave={() => setTip(null)}>
            <rect x={i * slot + 1} y="4" width={slot - 2} height={H - 4} rx="8" fill={isSel ? 'rgba(139,61,255,.2)' : 'transparent'} />
            {d && <path d={d} fill={fut ? COR.futuraFundo : pago ? COR.paga : COR.atual}
              {...(fut ? { stroke: COR.futuraBorda, strokeWidth: 1.5, strokeDasharray: '3 3' } : {})} />}
            {isSel && <text x={x + bw / 2} y={y - 7} textAnchor="middle" fill="#f7f2ff" fontSize="11" fontWeight="700">{Rk(vals[i])}</text>}
            <text x={x + bw / 2} y={H - 12} textAnchor="middle" fill={isSel ? '#f7f2ff' : '#a796c9'} fontSize="11" fontWeight={isSel ? 700 : 500}>{mesSo(m)}</text>
          </g>
        )
      })}
    </svg>
    <div className="leg">
      <span><i style={{ background: COR.paga }} />Paga</span>
      <span><i style={{ background: COR.atual }} />Atual / em aberto</span>
      <span><i style={{ border: `1.5px dashed ${COR.futuraBorda}` }} />Futura (parcelas)</span>
    </div>
    {tip && <div className="tip" style={{ left: Math.min(window.innerWidth - 230, tip.x + 12), top: tip.y - 40 }}>{tip.t}</div>}
  </>
}
