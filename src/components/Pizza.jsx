import { useState } from 'react'
import { R } from '../lib/format'
import { CAT_GASTO, CORES_GRAFICO } from '../lib/constants'

const MAX = 7, DEMAIS = '#8f83ad'

/** Fatias a partir das categorias (do maior pro menor): as 7 maiores com cor própria e o resto junto em "Demais". */
export function fatias(cats) {
  // nome que não é categoria (conta do mês): o próprio nome escolhe a cor, pra ela não mudar de um mês pro outro
  const pos = c => { const i = CAT_GASTO.indexOf(c); return i < 0 ? CAT_GASTO.length + [...c].reduce((h, l) => (h * 31 + l.charCodeAt()) % 9973, 7) : i }
  const corte = cats.length > MAX + 1 ? MAX : cats.length, livres = [...CORES_GRAFICO], cor = {}
  // cada categoria tem uma cor preferida; se já estiver em uso neste mês, pega a próxima livre
  cats.slice(0, corte).map(c => c.cat).sort((a, b) => pos(a) - pos(b)).forEach(c => {
    const i = Math.max(0, livres.indexOf(CORES_GRAFICO[pos(c) % CORES_GRAFICO.length])); cor[c] = livres.splice(i, 1)[0]
  })
  const out = cats.slice(0, corte).map(c => ({ nome: c.cat, cats: [c.cat], valor: c.valor, cor: cor[c.cat] })), resto = cats.slice(corte)
  if (resto.length) out.push({ nome: 'Demais', cats: resto.map(c => c.cat), valor: resto.reduce((t, c) => t + c.valor, 0), cor: DEMAIS })
  return out
}

const ponto = (r, a) => `${(100 + r * Math.sin(a)).toFixed(2)},${(100 - r * Math.cos(a)).toFixed(2)}`

/** Rosca com o total no meio. Tocar numa fatia abre a categoria na lista. */
export default function Pizza({ fs, total, sel, onSel }) {
  const [foco, setFoco] = useState(null)
  const f = fs.find(x => x.nome === foco) || fs.find(x => x.cats.includes(sel))
  let a = 0
  return (
    <svg viewBox="0 0 200 200" role="group" aria-label="Gráfico de pizza" className="pizza">
      {fs.map(x => {
        const ini = a, fim = a += Math.min(x.valor / total, .9999) * 2 * Math.PI, g = fim - ini > Math.PI ? 1 : 0
        const abre = () => onSel(x.cats.includes(sel) ? sel : x.cats[0])
        return <path key={x.nome} fill={x.cor} stroke="#1a0f35" strokeWidth={fs.length > 1 ? 2 : 0} opacity={f && f !== x ? .45 : 1}
          d={`M${ponto(96, ini)}A96,96 0 ${g} 1 ${ponto(96, fim)}L${ponto(60, fim)}A60,60 0 ${g} 0 ${ponto(60, ini)}Z`}
          role="button" tabIndex="0" aria-label={`${x.nome}: ${R(x.valor)}`} onClick={abre}
          onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abre() } }}
          onMouseEnter={() => setFoco(x.nome)} onMouseLeave={() => setFoco(null)} />
      })}
      <g textAnchor="middle" pointerEvents="none">
        <text x="100" y="88" fill="#b3a3d6" fontSize="10">{!f ? 'Total' : f.nome.length > 19 ? f.nome.slice(0, 18) + '…' : f.nome}</text>
        <text x="100" y="107" fill="#f7f2ff" fontSize="17" fontWeight="700">{R(f ? f.valor : total)}</text>
        {f && <text x="100" y="122" fill="#b3a3d6" fontSize="10">{Math.round(f.valor / total * 100)}%</text>}
      </g>
    </svg>
  )
}
