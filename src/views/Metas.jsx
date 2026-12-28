import { useStore } from '../store'
import Icon from '../components/Icon'
import { useSheet } from '../components/Sheet'
import { useDialog } from '../components/Dialog'
import { AddTile, Card, Empty, IconBtn } from '../components/ui'
import { mexeNoSaldo, ritmoCx, saldoCx } from '../lib/calc'
import { br, dBR, hoje, num, R, uid } from '../lib/format'

const SEM = 6048e5
const mesAno = d => d.toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' }).replace('.', '').replace(' de ', '/')

/** Ícone da meta pelo tipo/nome. */
const iconeMeta = c => c.tipo === 'moto' ? 'moto'
  : /viag|chile|trip|f[ée]rias/i.test(c.nome) ? 'plane'
  : /reserva|emerg/i.test(c.nome) ? 'shield' : 'target'

/** Números da meta usados no card e no detalhe. */
function info(S, c) {
  const saldo = saldoCx(S, c.id), rit = ritmoCx(S, c.id), meta = c.meta || 0
  const falta = Math.max(0, meta - saldo), p = meta ? Math.min(1, saldo / meta) : 0
  const semanas = c.data ? Math.max(1, Math.ceil((new Date(c.data + 'T12:00') - new Date()) / SEM)) : 0
  const previsao = meta && falta && rit > 0 ? new Date(Date.now() + Math.ceil(falta / rit) * SEM) : null
  const atrasada = previsao && c.data && previsao > new Date(c.data + 'T12:00')
  return { saldo, rit, meta, falta, p, semanas, porSemana: semanas ? falta / semanas : 0, previsao, atrasada, batida: meta > 0 && !falta }
}

/** Anel de progresso. */
function Anel({ p, size = 64, stroke = 7, children }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r
  return (
    <div className="anel" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={r} className="anel-bg" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} className={'anel-fg' + (p >= 1 ? ' ok' : '')} strokeWidth={stroke}
          strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(0, Math.min(1, p)))} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </svg>
      <div className="anel-in">{children}</div>
    </div>
  )
}

function useAcoes() {
  const { S, update } = useStore()
  const dlg = useDialog()
  const mov = async (c, sinal) => {
    const r = await dlg.form({
      titulo: sinal > 0 ? `Guardar em ${c.nome}` : `Retirar de ${c.nome}`,
      campos: [{ name: 'valor', label: 'Valor', tipo: 'money', placeholder: '0,00' }, { name: 'desc', label: 'Descrição (opcional)', placeholder: sinal > 0 ? 'Depósito' : 'Retirada' },
        { name: 'saldo', label: sinal > 0 ? 'De onde vem' : 'Pra onde vai', opcoes: sinal > 0
          ? [['sim', 'Do saldo do mês'], ['nao', 'Já estava guardado (não desconta do saldo)']]
          : [['sim', 'Volta pro saldo do mês'], ['nao', 'Já gastei (não volta pro saldo)']] }],
      ok: sinal > 0 ? 'Guardar' : 'Retirar',
    })
    const v = num(r?.valor); if (!v) return
    update(s => { s.movs.push({ id: uid(), cx: c.id, valor: v * sinal, data: hoje(), desc: r.desc || (sinal > 0 ? 'Depósito manual' : 'Retirada'), ...(r.saldo === 'nao' && { fora: true }) }) })
  }
  const editar = async c => {
    const r = await dlg.form({
      titulo: 'Editar meta', campos: [
        { name: 'nome', label: 'Nome', valor: c.nome },
        { name: 'meta', label: 'Valor da meta', valor: br(c.meta || ''), tipo: 'money', placeholder: 'sem meta', meia: true },
        { name: 'data', label: 'Até quando', valor: c.data || '', tipo: 'date', meia: true },
      ],
    })
    if (!r) return
    update(s => { const x = s.caixinhas.find(y => y.id === c.id); x.nome = r.nome || x.nome; x.meta = num(r.meta); x.data = r.data || '' })
  }
  const excluir = async (c, depois) => {
    const tem = saldoCx(S, c.id)
    if (!await dlg.confirmar({ titulo: `Excluir ${c.nome}?`, texto: 'A meta será apagada.' + (tem > 0 ? ` Os ${R(tem)} guardados não voltam pro saldo do mês. Se quiser eles de volta, toque em Retirar antes.` : ''), ok: 'Excluir', perigo: true, icone: 'trash' })) return
    update(s => { s.caixinhas = s.caixinhas.filter(x => x.id !== c.id); s.movs = s.movs.filter(x => x.cx !== c.id || mexeNoSaldo(x)); s.movs.forEach(x => { if (x.cx === c.id) x.nome = c.nome }) }) // o que mexeu no saldo fica no extrato
    depois?.()
  }
  return { mov, editar, excluir }
}

export default function Metas({ go, route }) {
  const { S } = useStore()
  const c = route.meta && S.caixinhas.find(x => x.id === route.meta)
  return c ? <Detalhe c={c} voltar={() => go('metas')} /> : <Lista go={go} />
}

/* ---------------- visão geral ---------------- */
function Lista({ go }) {
  const { S } = useStore()
  const { open } = useSheet()
  const { mov } = useAcoes()
  const metas = S.caixinhas.filter(c => c.tipo !== 'caixa')
  const dados = metas.map(c => [c, info(S, c)])
  const guardado = dados.reduce((t, [, i]) => t + i.saldo, 0)
  const alvo = dados.reduce((t, [, i]) => t + i.meta, 0)
  const porSem = dados.reduce((t, [, i]) => t + i.rit, 0)

  return <>
    <div className="hero metas-hero">
      <div>
        <small>Guardado nas metas</small>
        <div className="hv">{R(guardado)}</div>
        <div className="hrow plain">
          <div><small>Somando os objetivos</small><b>{alvo ? R(alvo) : '–'}</b></div>
          <div><small>Entrando por semana</small><b>{porSem ? R(porSem) : '–'}</b></div>
        </div>
      </div>
      {alvo > 0 && <Anel p={guardado / alvo} size={128} stroke={11}><b>{Math.round(guardado / alvo * 100)}%</b><small>do total</small></Anel>}
    </div>

    <div className="metas-grid">
      {dados.map(([c, i]) => (
        <div className="meta-card" key={c.id} role="button" tabIndex={0}
          onClick={() => go('metas', { meta: c.id })} onKeyDown={e => e.key === 'Enter' && go('metas', { meta: c.id })}>
          <div className="mc-top">
            <span className="mc-ico"><Icon n={iconeMeta(c)} s={20} /></span>
            <div className="mc-tit">
              <b>{c.nome}</b>
              <small>{c.data ? `até ${dBR(c.data)}` : i.meta ? 'sem data definida' : 'sem meta definida'}</small>
            </div>
            {i.meta > 0 && <Anel p={i.p} size={58} stroke={6}><b className="sm">{Math.round(i.p * 100)}%</b></Anel>}
          </div>
          <div className="mc-val">
            <b>{R(i.saldo)}</b>{i.meta > 0 && <span> de {R(i.meta)}</span>}
          </div>
          <div className="mc-chips">
            {i.batida ? <span className="chip ok"><Icon n="check" s={12} /> Meta batida</span>
              : i.meta > 0 && <span className="chip">faltam {R(i.falta)}</span>}
            {c.pct > 0 && <span className="chip">{c.pct}% do Uber</span>}
            {i.previsao && <span className={'chip' + (i.atrasada ? ' warn' : '')}><Icon n="clock" s={12} /> {mesAno(i.previsao)}</span>}
          </div>
          <div className="mc-foot">
            <button className="s" onClick={e => { e.stopPropagation(); mov(c, 1) }}><Icon n="plus" s={14} /> Guardar</button>
            <span className="mc-ver">Ver detalhes <Icon n="right" s={14} /></span>
          </div>
        </div>
      ))}
      <AddTile label="Nova meta" onClick={() => open('projeto')} />
    </div>
  </>
}

/* ---------------- detalhe de uma meta ---------------- */
function Detalhe({ c, voltar }) {
  const { S, update } = useStore()
  const { open } = useSheet()
  const { mov, editar, excluir } = useAcoes()
  const i = info(S, c)
  const ideias = c.ideias || [], totIdeias = ideias.reduce((t, x) => t + (x.custo || 0), 0)
  const hist = S.movs.filter(x => x.cx === c.id).sort((a, b) => b.data.localeCompare(a.data))
  const ideia = (n, fn) => update(s => { fn(s.caixinhas.find(x => x.id === c.id).ideias, n) })

  return <>
    <button className="back" onClick={voltar}><Icon n="left" s={18} /> Metas</button>

    <div className="split-view">
      <div className="col-side">
        <div className="hero meta-hero">
          <div className="mh-top">
            <span className="mc-ico lg"><Icon n={iconeMeta(c)} s={24} /></span>
            <div className="mh-tit"><b className="mh-nome">{c.nome}</b><small>{c.data ? `até ${dBR(c.data)}` : 'sem data definida'}</small></div>
            <div className="mh-acts">
              <button onClick={() => editar(c)} title="Editar meta" aria-label="Editar meta"><Icon n="edit" s={16} /></button>
              {c.tipo === 'projeto' && <button onClick={() => excluir(c, voltar)} title="Excluir meta" aria-label="Excluir meta"><Icon n="trash" s={16} /></button>}
            </div>
          </div>
          <div className="mh-anel">
            <Anel p={i.p} size={200} stroke={14}>
              <b>{R(i.saldo)}</b>
              <small>{i.meta ? `de ${R(i.meta)}` : 'guardado'}</small>
            </Anel>
          </div>
          <div className="mh-btns">
            <button className="b" onClick={() => mov(c, 1)}><Icon n="plus" s={16} /> Guardar</button>
            <button className="s" onClick={() => mov(c, -1)}><Icon n="minus" s={16} /> Retirar</button>
          </div>
        </div>
      </div>

      <div className="col-main">
        <Card title="Plano" icon="target">
          {i.meta > 0 ? <div className="plano">
            <div><small>Falta</small><b className={i.batida ? 'pos' : ''}>{i.batida ? 'Meta batida!' : R(i.falta)}</b></div>
            <div><small>{c.data ? 'Precisa guardar' : 'Defina uma data'}</small><b>{c.data && !i.batida ? `${R(i.porSemana)}/sem` : '–'}</b></div>
            <div><small>No ritmo do Uber</small><b>{i.rit > 0 ? `${R(i.rit)}/sem` : '–'}</b></div>
            <div><small>Previsão</small><b className={i.atrasada ? 'warn' : ''}>{i.batida ? 'já chegou' : i.previsao ? mesAno(i.previsao) : 'lance o Uber'}</b></div>
          </div> : <div className="plano-vazio">
            <span>Defina quanto quer juntar e até quando pra ver o plano semanal.</span>
            <button className="s" onClick={() => editar(c)}>Definir meta</button>
          </div>}
          {i.atrasada && <small className="warn plano-aviso"><Icon n="alert" s={13} /> No ritmo atual você chega depois da data. Aumente a % do Uber em Ajustes ou guarde {R(i.porSemana)} por semana.</small>}
          {c.pct > 0 && <small className="mut plano-aviso">Recebe {c.pct}% do lucro de cada semana do Uber.</small>}
        </Card>

        {c.tipo === 'projeto' && <Card title="Ideias e custos" icon="bulb" action={{ label: 'Ideia', onClick: () => open('ideia', { cxId: c.id }) }}>
          {ideias.length === 0 && <Empty>Anote o que quer fazer e quanto custa — passagem, hospedagem, passeios…</Empty>}
          {ideias.map((x, n) => (
            <div className={'row ideia' + (x.feito ? ' feita' : '')} key={n}>
              <button className={'chk' + (x.feito ? ' on' : '')} onClick={() => ideia(n, (l, k) => { l[k].feito = !l[k].feito })} aria-label="Marcar como resolvida">
                {x.feito && <Icon n="check" s={14} />}
              </button>
              <div className="grow"><div>{x.texto}</div></div>
              {x.custo > 0 && <b>{R(x.custo)}</b>}
              <IconBtn n="x" title="Excluir ideia" onClick={() => ideia(n, (l, k) => { l.splice(k, 1) })} />
            </div>
          ))}
          {totIdeias > 0 && <div className="ideias-tot">
            <span>Custo estimado <b>{R(totIdeias)}</b></span>
            {totIdeias !== c.meta && <button className="add" onClick={() => update(s => { s.caixinhas.find(x => x.id === c.id).meta = totIdeias })}>Usar como meta</button>}
          </div>}
        </Card>}

        <Card title="Histórico" icon="list">
          {hist.length ? hist.map(x => (
            <div className="row" key={x.id}>
              <span className={'dot ' + (x.valor >= 0 ? 'in' : 'out')}><Icon n={x.valor >= 0 ? 'up' : 'down'} s={14} /></span>
              <div className="grow"><div>{x.desc}</div><small>{dBR(x.data)}{x.uberId ? ' · Uber' : x.fora ? ' · não mexeu no saldo' : ''}</small></div>
              <b className={x.valor >= 0 ? 'pos' : 'neg'}>{x.valor >= 0 ? '+' : '−'} {R(Math.abs(x.valor))}</b>
            </div>
          )) : <Empty>Nada guardado ainda</Empty>}
        </Card>
      </div>
    </div>
  </>
}
