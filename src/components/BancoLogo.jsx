import { useState } from 'react'

const semOficial = new Set() // ids sem arquivo oficial em public/bancos (não tenta de novo)

/** Selo do banco. Usa public/bancos/<id>.svg|.png se existir; senão, o nome no estilo da marca. */
export default function BancoLogo({ b, grande }) {
  const [tentativa, setTentativa] = useState(() => (semOficial.has(b?.id) ? 2 : 0))
  if (!b) return null
  if (tentativa < 2) {
    const ext = tentativa === 0 ? 'svg' : 'png'
    return <img className={'bk-img' + (grande ? ' g' : '')} src={`/bancos/${b.id}.${ext}`} alt={b.nome}
      onError={() => { if (tentativa === 1) semOficial.add(b.id); setTentativa(tentativa + 1) }} />
  }
  return (
    <span className={'bk' + (b.estilo ? ' ' + b.estilo : '') + (b.sub ? ' sub' : '') + (grande ? ' g' : '')} style={{ background: b.bg, color: b.tx }} title={b.nome}>
      {b.marca}{b.sub && <i style={{ background: b.sub }} />}
    </span>
  )
}
