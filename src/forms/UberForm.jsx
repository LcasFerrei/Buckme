import { useState } from 'react'
import { useStore } from '../store'
import { useDialog } from '../components/Dialog'
import Icon from '../components/Icon'
import { custoKm } from '../lib/calc'
import { lancarGastosUber } from '../lib/state'
import { br, hoje, num, R, uid } from '../lib/format'

export default function UberForm({ close }) {
  const { S, update, toast } = useStore()
  const dlg = useDialog()
  const [f, setF] = useState({ data: hoje(), bruto: '', especie: '', comb: '', outros: '', km: '', horas: '', somarKm: true })
  const [manual, setManual] = useState({}) // distribuição editada à mão
  const set = k => e => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  const bruto = num(f.bruto), gastos = num(f.comb) + num(f.outros)
  const lucro = bruto - gastos
  const km = num(f.km), horas = num(f.horas), ck = custoKm(S)
  const destinos = S.caixinhas.filter(c => c.pct > 0 || c.tipo === 'caixa')
  const valor = c => manual[c.id] ?? (lucro > 0 ? br((Math.round(lucro * c.pct) / 100).toFixed(2)) : '')
  const distribuido = destinos.reduce((t, c) => t + num(valor(c)), 0)
  const difere = lucro > 0 && Math.abs(distribuido - lucro) > .01

  const registrar = async e => {
    e.preventDefault()
    if (!bruto) return toast('Informe o ganho bruto')
    const dist = {}
    destinos.forEach(c => { const v = num(valor(c)); if (v > 0) dist[c.id] = v })
    const tot = Object.values(dist).reduce((a, b) => a + b, 0)
    if (Math.abs(tot - Math.max(lucro, 0)) > .01 && !await dlg.confirmar({ titulo: 'Distribuição diferente do lucro', texto: `Você distribuiu ${R(tot)}, mas o lucro da semana foi ${R(lucro)}. Registrar mesmo assim?`, ok: 'Registrar', icone: 'alert' })) return
    const id = uid(), data = f.data || hoje(), somou = f.somarKm && km > 0
    update(s => {
      Object.entries(dist).forEach(([cx, v]) => {
        const c = s.caixinhas.find(x => x.id === cx)
        if (c.tipo === 'caixa') s.entradas.push({ id: uid(), tipo: 'uber', desc: 'Uber (semana)', valor: v, data, uberId: id })
        else s.movs.push({ id: uid(), cx, valor: v, data, desc: 'Uber (semana)', uberId: id })
      })
      if (somou) s.moto.km += km
      // corridas pagas em dinheiro: essa parte do lucro está no bolso, não no banco
      if (num(f.especie) > 0) s.carteira.push({ id: uid(), tipo: 'uber', valor: num(f.especie), data, uberId: id })
      const w = { id, data, bruto, comb: num(f.comb), outros: num(f.outros), km, horas, lucro, dist, somou, gv: 1 }
      lancarGastosUber(s, w)
      s.uber.push(w)
    })
    toast(gastos > 0 ? 'Semana registrada — gastos lançados no extrato' : 'Semana registrada e distribuída!'); close()
  }

  return (
    <form className="f uf" onSubmit={registrar}>
      <section className="fsec full">
        <h4><Icon n="up" s={14} /> Quanto entrou</h4>
        <div className="fgrid">
          <label className="full">Ganho bruto no app<input inputMode="decimal" placeholder="0,00" className="money" value={f.bruto} onChange={set('bruto')} autoFocus /></label>
          <label>Semana de<input type="date" value={f.data} onChange={set('data')} /></label>
          <label>Recebi em dinheiro <span className="opc">opcional</span><input inputMode="decimal" placeholder="0,00" value={f.especie} onChange={set('especie')} title="Corridas que o passageiro pagou em espécie: vai pra carteira" /></label>
        </div>
      </section>

      <section className="fsec full">
        <h4><Icon n="down" s={14} /> Gastos da semana</h4>
        <div className="fgrid">
          <label>Combustível<input inputMode="decimal" placeholder="0,00" value={f.comb} onChange={set('comb')} /></label>
          <label>Outros<input inputMode="decimal" placeholder="lanche, lavagem…" value={f.outros} onChange={set('outros')} /></label>
        </div>
        <small className="fhint">Entram como gasto no extrato do mês, junto com o dinheiro do Uber que pagou eles.</small>
      </section>

      <section className="fsec full">
        <h4><Icon n="moto" s={14} /> Rodagem <span className="opc">opcional</span></h4>
        <div className="fgrid">
          <label>Km rodados<input inputMode="numeric" placeholder="0" value={f.km} onChange={set('km')} /></label>
          <label>Horas online<input inputMode="decimal" placeholder="0" value={f.horas} onChange={set('horas')} /></label>
          {km > 0 && <label className="full uf-chk"><input type="checkbox" checked={f.somarKm} onChange={set('somarKm')} /><span>Somar {km} km no hodômetro da moto</span></label>}
        </div>
      </section>

      <div className="full uf-res">
        <div className="uf-conta">
          <span>Bruto</span><b>{R(bruto)}</b>
          <span>Gastos</span><b className="neg">− {R(gastos)}</b>
        </div>
        <div className="uf-lucro">
          <small>Lucro da semana</small>
          <div className={'big ' + (lucro >= 0 ? 'pos' : 'neg')}>{R(lucro)}</div>
          {(horas > 0 || km > 0) && <small className="mut">
            {horas > 0 && `${R(lucro / horas)}/h`}{horas > 0 && km > 0 && ' · '}{km > 0 && `${R(lucro / km)}/km`}
            {km > 0 && ck > 0 && ` · desgaste da moto ≈ ${R(km * ck)}`}
          </small>}
        </div>
      </div>

      {lucro > 0 && <section className="fsec full uf-dsec">
        <h4><Icon n="wallet" s={14} /> Pra onde vai o lucro</h4>
        <div className="uf-dist">
          {destinos.map(c => (
            <label className="uf-dl" key={c.id}>
              <span className="uf-dn">{c.nome}<small>{c.pct}%</small></span>
              <span className="uf-in"><i>R$</i><input inputMode="decimal" value={valor(c)} onChange={e => setManual({ ...manual, [c.id]: e.target.value })} /></span>
            </label>
          ))}
        </div>
        {difere && <small className="warn">Distribuído {R(distribuido)} — diferente do lucro ({R(lucro)}).</small>}
      </section>}

      <div className="sheet-foot full">
        <button className="b full">Registrar semana</button>
      </div>
    </form>
  )
}
