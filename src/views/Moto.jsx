import { useStore } from '../store'
import Icon from '../components/Icon'
import { useSheet } from '../components/Sheet'
import { useDialog } from '../components/Dialog'
import { Card, Empty, IconBtn } from '../components/ui'
import { custoKm, saldoCx, ultimasSemanas } from '../lib/calc'
import { br, dBR, hoje, num, R, uid } from '../lib/format'

const fmtKm = n => Math.round(n).toLocaleString('pt-BR')
const JANELA = 1000 // "em breve" = faltam menos de 1.000 km (ou 20% do intervalo, o que for maior)

/** Situação de um item de manutenção. */
function situacao(i, km, kmSem) {
  const uso = Math.max(0, km - i.ultimo), falta = i.intervalo - uso, p = i.intervalo ? uso / i.intervalo : 0
  const st = falta <= 0 ? 'atrasado' : falta <= Math.max(JANELA * .5, i.intervalo * .2) ? 'breve' : 'ok'
  const semanas = kmSem > 0 && falta > 0 ? Math.ceil(falta / kmSem) : null
  return { uso, falta, p, st, semanas }
}
const ROTULO = { atrasado: 'Atrasado', breve: 'Em breve', ok: 'Em dia' }
const quando = s => s == null ? '' : s <= 1 ? 'esta semana' : s < 9 ? `≈ ${s} semanas` : `≈ ${Math.round(s / 4.3)} meses`

export default function Moto() {
  const { S, update, toast } = useStore()
  const { open } = useSheet()
  const dlg = useDialog()
  const km = S.moto.km, caixinha = saldoCx(S, 'moto')
  const ult = ultimasSemanas(S), kmSem = ult.length ? ult.reduce((t, w) => t + (w.km || 0), 0) / ult.length : 0
  const itens = S.moto.itens.map(i => ({ ...i, ...situacao(i, km, kmSem) })).sort((a, b) => a.falta / a.intervalo - b.falta / b.intervalo)
  const n = { atrasado: 0, breve: 0, ok: 0 }; itens.forEach(i => n[i.st]++)
  const proximos = itens.filter(i => i.falta <= JANELA), custoProx = proximos.reduce((t, i) => t + i.custo, 0)
  const hist = [...(S.moto.hist || [])].sort((a, b) => b.data.localeCompare(a.data) || b.km - a.km)
  const gastoAno = hist.filter(h => h.data.slice(0, 4) === hoje().slice(0, 4)).reduce((t, h) => t + h.valor, 0)

  const feito = async i => {
    const r = await dlg.form({
      titulo: i.nome, texto: 'Registrar manutenção feita',
      campos: [
        { name: 'km', label: 'Feito com (km)', valor: km, tipo: 'km', meia: true },
        { name: 'custo', label: 'Quanto custou?', valor: br(i.custo), tipo: 'money', meia: true },
      ],
      ok: 'Continuar',
    })
    if (!r) return
    const v = num(r.custo), kmFeito = num(r.km) || km
    let daCaixinha = false
    if (v > 0) {
      const de = await dlg.escolher({
        titulo: `De onde saiu ${R(v)}?`,
        opcoes: [
          { v: 'cx', label: 'Da caixinha da moto', desc: `Saldo: ${R(caixinha)}${caixinha < v ? ' — não cobre tudo' : ''}` },
          { v: 'gasto', label: 'Gasto do mês', desc: 'Entra no extrato como gasto' },
        ],
      })
      if (!de) return
      daCaixinha = de === 'cx'
    }
    update(s => {
      s.moto.itens.find(x => x.id === i.id).ultimo = kmFeito
      if (kmFeito > s.moto.km) s.moto.km = kmFeito
      s.moto.hist ??= []
      s.moto.hist.push({ id: uid(), item: i.nome, km: kmFeito, valor: v, data: hoje(), de: v > 0 ? (daCaixinha ? 'caixinha' : 'gasto') : '' })
      if (v > 0) {
        if (daCaixinha) s.movs.push({ id: uid(), cx: 'moto', valor: -v, data: hoje(), desc: i.nome, fora: true })
        else s.gastos.push({ id: uid(), desc: i.nome, valor: v, cat: 'Moto', data: hoje() })
      }
    })
    toast('Manutenção registrada')
  }
  const editar = async i => {
    const r = await dlg.form({
      titulo: `Editar ${i.nome}`, campos: [
        { name: 'nome', label: 'Nome', valor: i.nome },
        { name: 'ultimo', label: 'Última vez feito (km)', valor: i.ultimo, tipo: 'km', meia: true },
        { name: 'intervalo', label: 'Fazer a cada (km)', valor: i.intervalo, tipo: 'km', meia: true },
        { name: 'custo', label: 'Custo médio', valor: br(i.custo), tipo: 'money' },
      ],
    })
    if (!r) return
    update(s => { const x = s.moto.itens.find(y => y.id === i.id); x.nome = r.nome || x.nome; x.ultimo = num(r.ultimo); x.intervalo = num(r.intervalo) || x.intervalo; x.custo = num(r.custo) })
  }
  const excluir = async i => {
    if (await dlg.confirmar({ titulo: `Excluir ${i.nome}?`, texto: 'O item sai da lista de manutenções.', ok: 'Excluir', perigo: true, icone: 'trash' }))
      update(s => { s.moto.itens = s.moto.itens.filter(x => x.id !== i.id) })
  }
  const delHist = async h => {
    if (await dlg.confirmar({ titulo: 'Apagar do histórico?', texto: `${h.item} em ${dBR(h.data)}. O valor pago não volta pra caixinha nem sai do extrato.`, ok: 'Apagar', perigo: true, icone: 'trash' }))
      update(s => { s.moto.hist = s.moto.hist.filter(x => x.id !== h.id) })
  }

  return <div className="split-view">
    <div className="col-side">
      <div className="hero moto-hero">
        <div className="mo-top">
          <small><Icon n="gauge" s={15} /> Hodômetro</small>
          {kmSem > 0 && <span className="mo-sem">~{fmtKm(kmSem)} km/semana</span>}
        </div>
        <div className="odo">
          {String(Math.round(km)).padStart(6, '0').split('').map((d, k) => <span key={k}>{d}</span>)}
          <em>km</em>
        </div>
        <button className="mo-btn" onClick={() => open('km')}><Icon n="edit" s={15} /> Atualizar km</button>
        <div className="mo-stats">
          <div><small>Caixinha da moto</small><b>{R(caixinha)}</b></div>
          <div><small>Custo de manutenção</small><b>{R(custoKm(S))}/km</b></div>
        </div>
      </div>

      <div className="mo-status">
        <div className={'ms atrasado' + (n.atrasado ? '' : ' zero')}><b>{n.atrasado}</b><small>atrasada{n.atrasado === 1 ? '' : 's'}</small></div>
        <div className={'ms breve' + (n.breve ? '' : ' zero')}><b>{n.breve}</b><small>em breve</small></div>
        <div className="ms ok"><b>{n.ok}</b><small>em dia</small></div>
      </div>

      <Card title={`Próximos ${fmtKm(JANELA)} km`} icon="wallet">
        {proximos.length ? <>
          {proximos.map(i => <div className="mo-prox" key={i.id}><span>{i.nome}</span><b>{R(i.custo)}</b></div>)}
          <div className="mo-prox tot"><span>Total previsto</span><b>{R(custoProx)}</b></div>
          <div className={'mo-cobre ' + (caixinha >= custoProx ? 'sim' : 'nao')}>
            <Icon n={caixinha >= custoProx ? 'check' : 'alert'} s={14} />
            {caixinha >= custoProx ? 'A caixinha da moto cobre tudo' : `Faltam ${R(custoProx - caixinha)} na caixinha`}
          </div>
        </> : <Empty>Nada vence nos próximos {fmtKm(JANELA)} km</Empty>}
      </Card>
    </div>

    <div className="col-main">
      <Card title="Manutenções" icon="wrench" action={{ label: 'Item', onClick: () => open('motoItem') }}>
        {itens.length ? <div className="mo-grid">
          {itens.map(i => (
            <div className={'mi ' + i.st} key={i.id}>
              <div className="mi-top">
                <div className="mi-tit"><b>{i.nome}</b><small>a cada {fmtKm(i.intervalo)} km · {R(i.custo)}</small></div>
                <span className={'mi-tag ' + i.st}>{ROTULO[i.st]}</span>
              </div>
              <div className="mi-falta">
                {i.falta <= 0
                  ? <><b>{fmtKm(-i.falta)} km</b><span>passou do prazo</span></>
                  : <><b>{fmtKm(i.falta)} km</b><span>pra próxima{i.semanas ? ` · ${quando(i.semanas)}` : ''}</span></>}
              </div>
              <div className="mi-bar"><i style={{ width: `${Math.min(100, i.p * 100)}%` }} /></div>
              <div className="mi-foot">
                <small>última em {fmtKm(i.ultimo)} km · próxima em {fmtKm(i.ultimo + i.intervalo)} km</small>
                <div className="mi-acts">
                  <IconBtn n="edit" title="Editar" onClick={() => editar(i)} />
                  <IconBtn n="trash" title="Excluir" onClick={() => excluir(i)} />
                  <button className="s mi-feito" onClick={() => feito(i)}><Icon n="check" s={14} /> Feito</button>
                </div>
              </div>
            </div>
          ))}
        </div> : <Empty>Nenhum item de manutenção</Empty>}
      </Card>

      <Card title="Histórico de serviços" icon="list">
        {hist.length ? <>
          {gastoAno > 0 && <div className="mo-ano"><span>Gasto com manutenção em {hoje().slice(0, 4)}</span><b>{R(gastoAno)}</b></div>}
          {hist.map(h => (
            <div className="row" key={h.id}>
              <span className="dot out"><Icon n="wrench" s={14} /></span>
              <div className="grow"><div>{h.item}</div><small>{dBR(h.data)} · {fmtKm(h.km)} km{h.de ? ` · ${h.de === 'caixinha' ? 'pago pela caixinha' : 'gasto do mês'}` : ''}</small></div>
              <b>{h.valor ? R(h.valor) : '–'}</b>
              <IconBtn n="x" title="Apagar do histórico" onClick={() => delHist(h)} />
            </div>
          ))}
        </> : <Empty>Quando você marcar uma manutenção como feita, ela aparece aqui.</Empty>}
      </Card>
    </div>
  </div>
}
