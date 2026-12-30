import { useStore } from '../store'
import { useDialog } from '../components/Dialog'
import Icon from '../components/Icon'
import { useSheet } from '../components/Sheet'
import { Card, Empty, IconBtn, Seg } from '../components/ui'
import UberPrevisao from './UberPrevisao'
import { ultimasSemanas } from '../lib/calc'
import { dBR, mesAtual, R } from '../lib/format'

export default function Uber({ go, route }) {
  const aba = route.seg || 'semanas'
  const tabs = <Seg value={aba} onChange={v => go('uber', { seg: v })} options={[['semanas', 'Semanas'], ['previsao', 'Meta da semana']]} />
  if (aba === 'previsao') return <>{tabs}<UberPrevisao go={go} mes={route.alvo} /></>
  const { S, update } = useStore()
  const dlg = useDialog()
  const { open } = useSheet()
  const sem = [...S.uber].sort((a, b) => b.data.localeCompare(a.data)), m = mesAtual()
  const ult = ultimasSemanas(S), media = ult.length ? ult.reduce((t, w) => t + w.lucro, 0) / ult.length : 0
  const hs = sem.reduce((t, w) => t + w.horas, 0), lt = sem.reduce((t, w) => t + w.lucro, 0)
  const lucroMes = sem.filter(w => w.data.slice(0, 7) === m).reduce((t, w) => t + w.lucro, 0)

  const excluir = async w => {
    if (!await dlg.confirmar({ titulo: 'Excluir esta semana?', texto: 'Os valores distribuídos saem das caixinhas e os gastos da semana saem do extrato.', ok: 'Excluir', perigo: true, icone: 'trash' })) return
    update(s => {
      s.uber = s.uber.filter(x => x.id !== w.id)
      s.entradas = s.entradas.filter(x => x.uberId !== w.id)
      s.gastos = s.gastos.filter(x => x.uberId !== w.id)
      s.movs = s.movs.filter(x => x.uberId !== w.id)
      s.carteira = s.carteira.filter(x => x.uberId !== w.id)
      if (w.somou) s.moto.km = Math.max(0, s.moto.km - w.km)
    })
  }

  return <>{tabs}<div className="split-view">
    <div className="col-side">
    <div className="hero">
      <small>Lucro do Uber no mês</small>
      <div className="hv">{R(lucroMes)}</div>
      <div className="hrow plain">
        <div><small>Média por semana</small><b>{R(media)}</b></div>
        <div><small>Lucro por hora</small><b>{hs ? R(lt / hs) : '–'}</b></div>
      </div>
    </div>
    <button className="s full-w" style={{ margin: '0 0 12px' }} onClick={() => go('uber', { seg: 'previsao' })}><Icon n="target" s={16} /> Veja a meta na Uber</button>
    <button className="b big-cta" onClick={() => open('uber')}><Icon n="plus" s={18} /> Lançar semana</button>

    </div>
    <div className="col-main">
    <Card title="Histórico">
      {sem.length ? sem.map(w => (
        <div className="row" key={w.id}>
          <div className="grow">
            <div><b className="pos">{R(w.lucro)}</b> <small>semana de {dBR(w.data)}</small></div>
            <small>bruto {R(w.bruto)} · comb. {R(w.comb)}{w.km ? ` · ${w.km} km` : ''}{w.horas ? ` · ${R(w.lucro / w.horas)}/h` : ''}</small><br />
            <small>{Object.entries(w.dist).map(([id, v]) => `${S.caixinhas.find(x => x.id === id)?.nome ?? '?'}: ${R(v)}`).join(' · ')}</small>
          </div>
          <IconBtn n="x" title="Excluir semana" onClick={() => excluir(w)} />
        </div>
      )) : <Empty>Nenhuma semana lançada ainda</Empty>}
    </Card>
    </div>
  </div></>
}
