import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../store'
import { useDialog } from '../components/Dialog'
import { useSheet } from '../components/Sheet'
import { usePagar } from '../components/usePagar'
import Icon from '../components/Icon'
import { Card, Empty, IconBtn } from '../components/ui'
import { CAT_EVENTO, REPETE, eventosGoogle, gerarIcs, grade, itensDoMes, proximos } from '../lib/agenda'
import { sincronizarGoogle, useGoogle } from '../lib/google'
import { addM, dBR, diaSemana, hoje, MESES, nomeMes, R } from '../lib/format'

const SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const corDe = x => x.tipo === 'evento' ? x.cor
  : x.tipo === 'pag' ? (x.pago ? '#7d6fa8' : '#ff6b8a') : x.tipo === 'salario' ? '#47e891' : '#ffc857'
const diaLongo = d => { const s = diaSemana(d); return `${s[0].toUpperCase() + s.slice(1)}, ${+d.slice(8)} de ${MESES[+d.slice(5, 7) - 1].toLowerCase()}` }

export default function Agenda({ route, go }) {
  const { S } = useStore()
  const { open } = useSheet()
  const hj = hoje()
  const mes = /^\d{4}-\d{2}$/.test(route.alvo || '') ? route.alvo : hj.slice(0, 7)
  const [sel, setSel] = useState(route.dia?.slice(0, 7) === mes ? route.dia : mes === hj.slice(0, 7) ? hj : `${mes}-01`)
  // trocar de mês passa pelo endereço (F5 mantém o mês); `dia` já abre com o dia escolhido
  const irMes = (m, dia) => go('agenda', { ...(m !== hj.slice(0, 7) && { alvo: m }), ...(dia && { dia }) })
  const itens = useMemo(() => itensDoMes(S, mes), [S, mes])
  const cel = grade(mes)
  const doMes = Object.values(itens).flat()
  const aPagar = doMes.filter(x => x.tipo === 'pag' && !x.pago).reduce((t, x) => t + x.valor, 0)
  const pago = doMes.filter(x => x.tipo === 'pag' && x.pago).reduce((t, x) => t + x.valor, 0)
  const nEv = doMes.filter(x => x.tipo === 'evento').length
  const doDia = sel.slice(0, 7) === mes ? itens[sel] || [] : []
  const prox = useMemo(() => proximos(S, hj, 14), [S, hj])

  // no computador a agenda ocupa exatamente a altura da tela: nada de rolar a página
  const caixa = useRef(null)
  useEffect(() => {
    const ajustar = () => {
      const el = caixa.current
      if (!el) return
      if (innerWidth < 1024) { el.style.height = ''; return }
      const top = el.getBoundingClientRect().top + scrollY
      el.style.height = Math.max(400, innerHeight - top - 16) + 'px'
    }
    ajustar(); addEventListener('resize', ajustar)
    return () => removeEventListener('resize', ajustar)
  }, [])

  const dlg = useDialog()
  const { toast } = useStore()
  const g = useGoogle()
  const google = async () => {
    if (g?.vinculado) {
      const r = await sincronizarGoogle(eventosGoogle(S, hj))
      return r.erro ? dlg.avisar({ titulo: 'Não deu pra enviar tudo', texto: r.erro, icone: 'alert' }) : toast('Google Agenda em dia')
    }
    const v = await dlg.escolher({ titulo: 'Levar pro Google Agenda', opcoes: [
      { v: 'vincular', label: 'Vincular minha conta do Google', desc: 'Atualiza sozinho sempre que algo mudar (em Ajustes)' },
      { v: 'ics', label: 'Baixar arquivo (.ics)', desc: 'Importa uma vez em calendar.google.com, Outlook ou celular' }] })
    if (v === 'vincular') return go('ajustes')
    if (v === 'ics' && await dlg.confirmar({ titulo: 'Levar pro Google Agenda', icone: 'calendar', ok: 'Baixar arquivo',
      texto: 'Baixe o arquivo com seus eventos e as contas em aberto dos próximos 12 meses e importe em calendar.google.com (Configurações › Importar e exportar). Também abre no Outlook e na agenda do celular. A sincronização automática vem depois.' })) exportar()
  }
  const exportar = () => {
    const blob = new Blob([gerarIcs(S, hj)], { type: 'text/calendar;charset=utf-8' })
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'buckme-agenda.ics' })
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }

  return <div className="agenda" ref={caixa}>
    <div className="ag-main">
      <Card className="ag-cal">
        <div className="ag-top">
          <div className="ag-mes">
            <button className="x" onClick={() => irMes(addM(mes, -1))} aria-label="Mês anterior"><Icon n="left" s={20} /></button>
            <h2>{nomeMes(mes)}</h2>
            <button className="x" onClick={() => irMes(addM(mes, 1))} aria-label="Próximo mês"><Icon n="right" s={20} /></button>
          </div>
          {mes !== hj.slice(0, 7) && <button className="add" onClick={() => irMes(hj.slice(0, 7), hj)}>Hoje</button>}
          <button className="s ag-gg" onClick={google} title="Levar pro Google Agenda"><Icon n={g?.vinculado ? 'upload' : 'download'} s={15} /><span>{g?.vinculado ? 'Sincronizar Google' : 'Google Agenda'}</span></button>
          <button className="b ag-novo" onClick={() => open('evento', { data: sel })}><Icon n="plus" s={16} /> Evento</button>
        </div>
        <div className="ag-resumo">
          <span><i style={{ background: '#ff6b8a' }} />A pagar <b>{R(aPagar)}</b></span>
          <span><i style={{ background: '#7d6fa8' }} />Pago <b>{R(pago)}</b></span>
          <span><i style={{ background: CAT_EVENTO.pessoal[1] }} />{nEv} {nEv === 1 ? 'evento' : 'eventos'}</span>
        </div>
        <div className="ag-grade">
          {SEMANA.map(s => <div key={s} className="ag-sem">{s}</div>)}
          {cel.map((d, i) => {
            if (!d) return <div key={'v' + i} className="ag-dia vazio" />
            const l = itens[d] || [], deve = l.some(x => x.tipo === 'pag' && !x.pago)
            return <button key={d} className={'ag-dia' + (d === hj ? ' hoje' : '') + (d === sel ? ' sel' : '') + (d < hj ? ' passou' : '') + (deve && d < hj ? ' atrasado' : '')}
              onClick={() => setSel(d)} onDoubleClick={() => open('evento', { data: d })} aria-label={`${dBR(d)}: ${l.length} item(ns)`}>
              <span className="ag-n">{+d.slice(8)}</span>
              <span className="ag-chips">
                {l.slice(0, 3).map(x => <span key={x.tipo + x.id} className={'ag-chip ' + x.tipo + (x.pago ? ' ok' : '')} style={{ '--c': corDe(x) }}>
                  {x.hora && <em>{x.hora}</em>}{x.titulo}</span>)}
                {l.length > 3 && <span className="ag-mais">+{l.length - 3}</span>}
              </span>
              {l.length > 0 && <span className="ag-pontos">{l.slice(0, 4).map(x => <i key={x.tipo + x.id} style={{ background: corDe(x) }} />)}</span>}
            </button>
          })}
        </div>
      </Card>
    </div>

    <div className="ag-side">
      <Card className="ag-dia-card">
        <div className="card-head">
          <h3><Icon n="calendar" s={15} />{diaLongo(sel)}</h3>
        </div>
        <div className="ag-acoes">
          <button className="add" onClick={() => open('evento', { data: sel })}><Icon n="plus" s={14} />Evento</button>
          <button className="add" onClick={() => open('conta', { data: sel })}><Icon n="plus" s={14} />Pagamento</button>
        </div>
        {doDia.length ? doDia.map(x => <Item key={x.tipo + x.id} x={x} />) : <Empty>Nada marcado neste dia</Empty>}
      </Card>

      <Card title="Próximos 14 dias (a partir de hoje)" icon="clock" className="ag-prox">
        {prox.length ? prox.map(x => (
          <button key={x.tipo + x.id + x.data} className="ag-px" onClick={() => x.data.slice(0, 7) !== mes ? irMes(x.data.slice(0, 7), x.data) : setSel(x.data)}>
            <span className="ag-px-d"><b>{+x.data.slice(8)}</b><small>{diaSemana(x.data).slice(0, 3)}</small></span>
            <i style={{ background: corDe(x) }} />
            <span className="grow">{x.titulo}{x.hora && <small> · {x.hora}</small>}</span>
            {x.valor != null && <b className={x.pago ? 'mut' : x.tipo === 'salario' ? 'pos' : ''}>{R(x.valor)}</b>}
          </button>
        )) : <Empty>Nada nos próximos dias</Empty>}
      </Card>

    </div>
  </div>
}

/** Linha de um item do dia: conta (marca paga), salário, prazo de meta ou evento (edita). */
function Item({ x }) {
  const { S, update, toast } = useStore()
  const { open } = useSheet()
  const dlg = useDialog()
  const pagar = usePagar()
  if (x.tipo === 'pag') return (
    <div className="row ag-item">
      <button className={'chk' + (x.pago ? ' on' : '')} disabled={x.k === 'a'} onClick={() => pagar(x.k, x.id, x.mes)} aria-label={x.pago ? 'Desmarcar pagamento' : 'Marcar como pago'}>
        {x.pago && <Icon n="check" s={14} />}
      </button>
      <div className="grow"><div>{x.titulo}</div><small>{x.pago ? 'Pago · ' : 'A pagar · '}{x.info}</small></div>
      <b className={x.pago ? 'mut' : ''}>{R(x.valor)}</b>
    </div>
  )
  if (x.tipo === 'salario' || x.tipo === 'meta') return (
    <div className="row ag-item">
      <span className="ag-ic" style={{ '--c': corDe(x) }}><Icon n={x.tipo === 'salario' ? 'wallet' : 'target'} s={15} /></span>
      <div className="grow"><div>{x.titulo}</div><small>{x.tipo === 'salario' ? (x.pago ? 'Já lançado' : 'Previsto') : 'Data que você definiu na meta'}</small></div>
      {x.valor != null && <b className="pos">{R(x.valor)}</b>}
    </div>
  )
  const ev = x.ev, nomeCat = x.catNome
  const del = async () => {
    if (ev.repete) {
      const r = await dlg.escolher({ titulo: 'Excluir evento', texto: `${ev.titulo} se repete (${REPETE[ev.repete].toLowerCase()}).`, opcoes: [
        { v: 'dia', label: 'Só deste dia', desc: dBR(x.data) }, { v: 'todos', label: 'Todas as repetições', desc: 'Some da agenda inteira' }] })
      if (!r) return
      update(s => { const e = s.agenda.find(y => y.id === ev.id); if (r === 'dia') (e.pular ||= []).push(x.data); else s.agenda = s.agenda.filter(y => y.id !== ev.id) })
    } else {
      if (!await dlg.confirmar({ titulo: 'Excluir evento?', texto: ev.titulo, ok: 'Excluir', perigo: true, icone: 'trash' })) return
      update(s => { s.agenda = s.agenda.filter(y => y.id !== ev.id) })
    }
    toast('Evento excluído')
  }
  return (
    <div className="row ag-item">
      <span className="ag-ic" style={{ '--c': corDe(x) }}><Icon n="calendar" s={15} /></span>
      <div className="grow"><div>{ev.titulo}</div>
        <small>{ev.hora || 'Dia todo'} · {nomeCat}{ev.repete ? ' · ' + REPETE[ev.repete].toLowerCase() : ''}</small>
        {ev.nota && <small className="nota">{ev.nota}</small>}
      </div>
      <IconBtn n="edit" title="Editar" onClick={() => open('evento', { ev: S.agenda.find(y => y.id === ev.id) })} />
      <IconBtn n="x" title="Excluir" onClick={del} />
    </div>
  )
}
