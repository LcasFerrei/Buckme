import { useStore } from '../store'
import Icon from '../components/Icon'

const OPCOES = [
  ['entrada', 'up', 'Entrada', 'salário, extra'],
  ['gasto', 'down', 'Gasto', 'dia a dia'],
  ['compra', 'card', 'Compra', 'no cartão'],
  ['uber', 'car', 'Uber', 'semana'],
  ['conta', 'receipt', 'Conta', 'fixa ou do mês'],
  ['futura', 'calendar', 'Conta futura', 'IPVA, seguro'],
  ['emprestimo', 'wallet', 'Empréstimo', 'parcelado'],
  ['km', 'moto', 'Km da moto', 'hodômetro'],
]

export default function QuickMenu({ open }) {
  const { S } = useStore()
  return (
    <div className="quick">
      {OPCOES.map(([k, i, l, d]) => (
        <button key={k} onClick={() => open(k === 'compra' && !S.cartoes.length ? 'cartao' : k)}>
          <span className="qi"><Icon n={i} s={20} /></span>
          <b>{l}</b><small>{d}</small>
        </button>
      ))}
    </div>
  )
}
