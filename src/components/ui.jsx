import Icon from './Icon'
import { addM, nomeMes, R } from '../lib/format'

/** Bloco. `action` = { label, onClick, icon? } vira um botãozinho no canto do título. */
export const Card = ({ title, icon, action, children, className = '', ...resto }) => (
  <div className={'card ' + className} {...resto}>
    {(title || action) && <div className="card-head">
      {title ? <h3>{icon && <Icon n={icon} s={15} />}{title}</h3> : <span />}
      {action && <button className="add" onClick={action.onClick}><Icon n={action.icon || 'plus'} s={14} />{action.label}</button>}
    </div>}
    {children}
  </div>
)

/** Bloco tracejado de "adicionar". */
export const AddTile = ({ label, onClick }) => (
  <button className="add-tile" onClick={onClick}><Icon n="plus" s={18} />{label}</button>
)

export const Seg = ({ value, onChange, options }) => (
  <div className="seg">
    {options.map(([v, l]) => <button key={v} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>{l}</button>)}
  </div>
)

export const MonthNav = ({ mes, setMes }) => (
  <div className="mnav">
    <button className="x" onClick={() => setMes(addM(mes, -1))} aria-label="Mês anterior"><Icon n="left" s={20} /></button>
    <b>{nomeMes(mes)}</b>
    <button className="x" onClick={() => setMes(addM(mes, 1))} aria-label="Próximo mês"><Icon n="right" s={20} /></button>
  </div>
)

export const Bar = ({ p, color }) => (
  <div className="bar"><i style={{ width: `${Math.max(0, Math.min(100, p * 100))}%`, ...(color ? { background: color } : {}) }} /></div>
)

export const Empty = ({ children }) => <div className="empty">{children}</div>

export const Mini = ({ label, children, cls }) => <div className="mini"><small>{label}</small><b className={cls}>{children}</b></div>

export const IconBtn = ({ n, onClick, title }) => (
  <button className="x" onClick={onClick} title={title} aria-label={title}><Icon n={n} s={16} /></button>
)

/** Linha de conta com o botão redondo de "pago". `nota`: o que os outros devem dela. */
export function ContaRow({ c, onToggle, nota, children }) {
  return (
    <div className="row">
      <button className={'chk' + (c.pago ? ' on' : '')} disabled={!onToggle} onClick={onToggle} aria-label={c.pago ? 'Desmarcar pagamento' : 'Marcar como pago'}>
        {c.pago && <Icon n="check" s={14} />}
      </button>
      <div className="grow"><div>{c.desc}</div><small>dia {c.dia} · {c.info}</small>{nota && <small className="nota">{nota}</small>}</div>
      <b className={c.pago ? 'mut' : ''}>{R(c.valor)}</b>
      {children}
    </div>
  )
}
