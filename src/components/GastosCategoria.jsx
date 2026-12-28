import { useStore } from '../store'
import GraficoCategorias from './GraficoCategorias'
import { useSheet } from './Sheet'
import { IconBtn } from './ui'
import { gastosPorCategoria } from '../lib/calc'
import { dBR, nomeMes, R } from '../lib/format'

/** Onde gastou no mês: compras no cartão + gastos do dia a dia, por categoria. */
export default function GastosCategoria({ mes }) {
  const { S } = useStore()
  const { open } = useSheet()
  const editar = x => open(x.cartao ? 'compra' : 'gasto', { x: S[x.cartao ? 'compras' : 'gastos'].find(y => y.id === x.id) })

  return <GraficoCategorias titulo={`Onde gastei em ${nomeMes(mes).split(' ')[0].toLowerCase()}`} nota="cartão + gastos do dia a dia, sem as contas fixas"
    vazio="Nenhum gasto lançado neste mês" cats={gastosPorCategoria(S, mes)} item={(x, c) => (
      <div className="row" key={x.id}>
        <div className="grow"><div>{x.desc || c.cat}</div><small>{dBR(x.data)}{x.cartao ? ` · ${S.cartoes.find(k => k.id === x.cartao)?.nome || 'cartão'}` : ''}</small></div>
        <b>{R(x.valor)}</b><IconBtn n="edit" title="Editar" onClick={() => editar(x)} />
      </div>
    )} />
}
