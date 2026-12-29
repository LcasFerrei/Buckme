import { useState } from 'react'
import { useStore } from '../store'
import { useDialog } from '../components/Dialog'
import Icon from '../components/Icon'
import { CORES_TIPO, REPETE, tiposDe } from '../lib/agenda'
import { dBR, formData, hoje, uid } from '../lib/format'

/** Novo evento (com `data` sugerida) ou edição (com `ev`). */
export function EventoForm({ ev, data, close }) {
  const { S, update, toast } = useStore()
  const dlg = useDialog()
  const [cat, setCat] = useState(ev?.cat || 'pessoal')
  const tipos = tiposDe(S), meus = S.tiposAgenda || []
  const [repete, setRepete] = useState(ev?.repete || '')
  const [criando, setCriando] = useState(false)
  const criarTipo = (nome, cor) => {
    const igual = Object.entries(tipos).find(([, [n]]) => n.toLowerCase() === nome.toLowerCase())
    if (igual) { setCat(igual[0]); setCriando(false); return }
    const id = 't' + uid()
    update(s => { (s.tiposAgenda ||= []).push({ id, nome, cor }) })
    setCat(id); setCriando(false); toast(`Tipo "${nome}" criado`)
  }
  const apagarTipo = async k => {
    const t = meus.find(x => x.id === k), usados = (S.agenda || []).filter(e => e.cat === k).length
    if (!await dlg.confirmar({ titulo: `Apagar o tipo "${t.nome}"?`, texto: usados ? `${usados} evento(s) desse tipo passam para "Outro".` : 'Nenhum evento usa esse tipo.', ok: 'Apagar', perigo: true, icone: 'trash' })) return
    update(s => { s.tiposAgenda = s.tiposAgenda.filter(x => x.id !== k); s.agenda.forEach(e => { if (e.cat === k) e.cat = 'outro' }) })
    setCat('outro')
  }
  const salvar = e => {
    const d = formData(e)
    const x = { titulo: d.titulo.trim(), data: d.data, hora: d.hora || '', cat, repete: repete || undefined, ate: repete && d.ate ? d.ate : undefined, nota: d.nota?.trim() || undefined }
    if (ev) update(s => { Object.assign(s.agenda.find(y => y.id === ev.id), x) })
    else update(s => { (s.agenda ||= []).push({ id: uid(), ...x }) })
    toast(ev ? 'Evento atualizado' : 'Evento na agenda'); close()
  }
  const excluir = async () => {
    if (!await dlg.confirmar({ titulo: 'Excluir evento?', texto: ev.repete ? `${ev.titulo}: todas as repetições saem da agenda.` : ev.titulo, ok: 'Excluir', perigo: true, icone: 'trash' })) return
    update(s => { s.agenda = s.agenda.filter(y => y.id !== ev.id) }); toast('Evento excluído'); close()
  }
  return (
    <form className="evento-form" onSubmit={salvar}>
      <div className="f ev-campos">
        <label className="full">O quê<input name="titulo" defaultValue={ev?.titulo || ''} placeholder="dentista, aniversário, entrega…" required autoFocus /></label>
        <label>Dia<input type="date" name="data" defaultValue={ev?.data || data || hoje()} required /></label>
        <label>Hora<input type="time" name="hora" defaultValue={ev?.hora || ''} /></label>
        <label className={repete ? '' : 'full'}>Repete?
          <select value={repete} onChange={e => setRepete(e.target.value)}>{Object.entries(REPETE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </label>
        {repete && <label>Até quando<input type="date" name="ate" defaultValue={ev?.ate || ''} /></label>}
        <label className="full">Anotação<input name="nota" defaultValue={ev?.nota || ''} placeholder="opcional: endereço, o que levar…" /></label>
        <small className="mut full">Sem hora, o evento fica como "dia todo".{ev?.pular?.length ? ` Dias pulados: ${ev.pular.map(dBR).join(', ')}.` : ''}</small>
      </div>
      <div className="ev-tipos">
        <span className="lbl">Tipo</span>
        <div className="ev-cats">
          {Object.entries(tipos).map(([k, [nome, cor]]) => (
            <button type="button" key={k} className={'ev-cat' + (cat === k ? ' on' : '')} style={{ '--c': cor }} onClick={() => setCat(k)}><i />{nome}
              {meus.some(t => t.id === k) && cat === k && <span className="ev-cat-x" role="button" title="Apagar este tipo" onClick={e => { e.stopPropagation(); apagarTipo(k) }}><Icon n="x" s={12} /></span>}
            </button>
          ))}
          {!criando && <button type="button" className="ev-cat novo" onClick={() => setCriando(true)}><Icon n="plus" s={14} />Criar tipo</button>}
        </div>
        {criando && <NovoTipo cores={CORES_TIPO} usadas={meus.length} onCancel={() => setCriando(false)} onSave={criarTipo} />}
      </div>
      <div className="ev-bts sheet-foot">
        {ev && <button type="button" className="s danger" onClick={excluir}><Icon n="trash" s={15} /> Excluir evento</button>}
        <button className="b">{ev ? 'Salvar' : 'Adicionar à agenda'}</button>
      </div>
    </form>
  )
}

/** Campo pra digitar um tipo novo e escolher a cor. Enter salva, Esc cancela. */
function NovoTipo({ cores, usadas, onSave, onCancel }) {
  const [nome, setNome] = useState('')
  const [cor, setCor] = useState(cores[usadas % cores.length])
  const ok = () => nome.trim() && onSave(nome.trim().slice(0, 30), cor)
  return (
    <div className="ev-novo">
      <input value={nome} onChange={e => setNome(e.target.value)} placeholder="Nome do tipo: ex. Futebol, Terapia, Faculdade…" autoFocus maxLength={30}
        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); ok() } if (e.key === 'Escape') { e.stopPropagation(); onCancel() } }} />
      <div className="ev-novo-cores">
        {cores.map(c => <button type="button" key={c} className={'ev-cor' + (cor === c ? ' on' : '')} style={{ background: c }} onClick={() => setCor(c)} aria-label={'Cor ' + c} />)}
      </div>
      <div className="ev-novo-bt">
        <button type="button" className="s" onClick={onCancel}>Cancelar</button>
        <button type="button" className="b" disabled={!nome.trim()} onClick={ok}>Criar tipo</button>
      </div>
    </div>
  )
}
