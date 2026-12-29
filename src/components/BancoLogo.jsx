import { COM_LOGO } from '../lib/bancos'

/** Logo do banco: o oficial (public/bancos/<id>.svg) numa plaquinha branca; sem arquivo, o selo com o nome. */
export default function BancoLogo({ b, grande, solto }) {
  if (!b) return null
  if (COM_LOGO.has(b.id)) {
    if (solto) return <img className={'bk-solto ' + b.id} src={`/bancos/${b.id}.svg`} alt={b.nome} />
    return <span className={'bk-placa ' + b.id + (grande ? ' g' : '')} title={b.nome}><img src={`/bancos/${b.id}.svg`} alt={b.nome} /></span>
  }
  return (
    <span className={'bk' + (b.estilo ? ' ' + b.estilo : '') + (b.sub ? ' sub' : '') + (grande ? ' g' : '') + (solto ? ' solto' : '')} style={{ background: b.bg, color: b.tx }} title={b.nome}>
      {b.marca}{b.sub && <i style={{ background: b.sub }} />}
    </span>
  )
}
