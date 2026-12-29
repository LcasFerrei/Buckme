// Agenda: eventos que a pessoa cria + o que o app já sabe (contas, faturas, parcelas, salário, prazos das metas).
// Evento: { id, titulo, data: 'AAAA-MM-DD', hora?: 'HH:MM', cat, repete?: 'semanal' | 'mensal' | 'anual', ate?, pular?: [datas], nota? }
// `gid` fica reservado para a futura sincronização com o Google Agenda.
import { contasDoMes, salarioDe } from './calc'
import { addM, diaMes, pad } from './format'

export const CAT_EVENTO = {
  pessoal: ['Pessoal', '#a66bff'], trabalho: ['Trabalho', '#3ab0ff'], uber: ['Uber', '#ffb547'],
  saude: ['Saúde', '#47e891'], consulta: ['Consulta médica', '#2fd3b5'], academia: ['Academia', '#7ee36b'],
  familia: ['Família', '#ff8f6b'], aniversario: ['Aniversário', '#ff5fa2'], lazer: ['Lazer', '#ffd84d'],
  viagem: ['Viagem', '#ff7ab6'], estudos: ['Estudos', '#6b8bff'], casa: ['Casa', '#c2a27a'],
  moto: ['Moto/Carro', '#f0883e'], compras: ['Compras', '#e45bd8'], banco: ['Banco/Documentos', '#5cc8ff'],
  pet: ['Pet', '#b8e06a'], igreja: ['Igreja', '#d9c2ff'], outro: ['Outro', '#9d8fc4'],
}
/** Cores para os tipos que a pessoa cria. */
export const CORES_TIPO = ['#a66bff', '#3ab0ff', '#2fd3b5', '#47e891', '#ffd84d', '#ffb547', '#ff8f6b', '#ff5fa2', '#e45bd8', '#6b8bff', '#c2a27a', '#9d8fc4']
/** Tipos prontos + os criados pela pessoa (S.tiposAgenda = [{ id, nome, cor }]). id -> [nome, cor] */
export const tiposDe = S => ({ ...CAT_EVENTO, ...Object.fromEntries((S.tiposAgenda || []).map(t => [t.id, [t.nome, t.cor]])) })
export const REPETE = { '': 'Não repete', semanal: 'Toda semana', mensal: 'Todo mês', anual: 'Todo ano' }

const ultimoDia = m => { const [y, mm] = m.split('-').map(Number); return new Date(y, mm, 0).getDate() }
const dow = d => new Date(d + 'T12:00:00').getDay()

/** Datas em que o evento acontece dentro do mês m. */
export function datasNoMes(ev, m) {
  const fim = `${m}-${pad(ultimoDia(m))}`
  if (ev.data > fim || (ev.ate && ev.ate < `${m}-01`)) return []
  let ds = []
  if (!ev.repete) ds = ev.data.slice(0, 7) === m ? [ev.data] : []
  else if (ev.repete === 'mensal') ds = [diaMes(m, +ev.data.slice(8))]
  else if (ev.repete === 'anual') ds = ev.data.slice(5, 7) === m.slice(5) ? [diaMes(m, +ev.data.slice(8))] : []
  else if (ev.repete === 'semanal') {
    const alvo = dow(ev.data)
    for (let d = 1; d <= ultimoDia(m); d++) { const s = `${m}-${pad(d)}`; if (dow(s) === alvo) ds.push(s) }
  }
  return ds.filter(d => d >= ev.data && (!ev.ate || d <= ev.ate) && !(ev.pular || []).includes(d))
}

const ORDEM = { pag: 0, salario: 1, meta: 2, evento: 3 }

/** Tudo do mês, por dia: { 'AAAA-MM-DD': [item…] }. */
export function itensDoMes(S, m) {
  const out = {}, add = (d, x) => (out[d] ||= []).push({ ...x, data: d }), tipos = tiposDe(S)
  ;(S.agenda || []).forEach(ev => {
    const [catNome, cor] = tipos[ev.cat] || CAT_EVENTO.outro
    datasNoMes(ev, m).forEach(d => add(d, { tipo: 'evento', id: ev.id, titulo: ev.titulo, hora: ev.hora || '', cat: ev.cat, catNome, cor, ev }))
  })
  contasDoMes(S, m).forEach(c => add(diaMes(m, c.dia), { tipo: 'pag', id: c.id, k: c.k, titulo: c.desc, valor: c.valor, pago: c.pago, info: c.info, mes: m }))
  if (S.config.salario > 0) [m, addM(m, 1)].forEach(mm => {
    const s = salarioDe(S, mm)
    if (s.data.slice(0, 7) === m) add(s.data, { tipo: 'salario', id: 'sal' + mm, titulo: 'Salário', valor: S.config.salario, pago: s.lancado })
  })
  S.caixinhas.filter(c => c.data && c.data.slice(0, 7) === m).forEach(c => add(c.data, { tipo: 'meta', id: c.id, titulo: 'Prazo da meta: ' + c.nome }))
  Object.values(out).forEach(l => l.sort((a, b) => ORDEM[a.tipo] - ORDEM[b.tipo] || (a.hora || '').localeCompare(b.hora || '')))
  return out
}

/** Itens de hoje até n dias pra frente, em ordem. */
export function proximos(S, hoje, n = 14) {
  const ate = new Date(Date.parse(hoje + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10)
  const ms = [hoje.slice(0, 7)]
  while (ms.at(-1) < ate.slice(0, 7)) ms.push(addM(ms.at(-1), 1))
  return ms.flatMap(m => Object.entries(itensDoMes(S, m))).filter(([d]) => d >= hoje && d <= ate)
    .sort(([a], [b]) => a.localeCompare(b)).flatMap(([, l]) => l)
}

/** Semanas do mês pra desenhar o calendário (começa no domingo). null = célula vazia. */
export function grade(m) {
  const n = ultimoDia(m), ini = dow(`${m}-01`), cel = Array(ini).fill(null)
  for (let d = 1; d <= n; d++) cel.push(`${m}-${pad(d)}`)
  while (cel.length % 7) cel.push(null)
  return cel
}

/* ---------- exportar (.ics): abre no Google Agenda, Outlook, celular ---------- */
const esc = s => String(s || '').replace(/[\\;,]/g, c => '\\' + c).replace(/\n/g, '\\n')
const dt = d => d.replace(/-/g, '')
const RR = { semanal: 'WEEKLY', mensal: 'MONTHLY', anual: 'YEARLY' }

export function gerarIcs(S, hoje) {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Buckme//Agenda//PT-BR', 'CALSCALE:GREGORIAN']
  const dia1 = d => new Date(Date.parse(d + 'T00:00:00Z') + 864e5).toISOString().slice(0, 10)
  const ev = (uid, titulo, d, hora, extra = []) => {
    L.push('BEGIN:VEVENT', `UID:${uid}@buckme`, `DTSTAMP:${dt(hoje)}T000000Z`, `SUMMARY:${esc(titulo)}`)
    if (hora) {
      const [h, mi] = hora.split(':').map(Number), fim = h >= 23 ? "235900" : `${pad(h + 1)}${pad(mi)}00`
      L.push(`DTSTART:${dt(d)}T${hora.replace(':', '')}00`, `DTEND:${dt(d)}T${fim}`)
    } else L.push(`DTSTART;VALUE=DATE:${dt(d)}`, `DTEND;VALUE=DATE:${dt(dia1(d))}`)
    L.push(...extra, 'END:VEVENT')
  }
  ;(S.agenda || []).forEach(e => {
    const extra = []
    if (e.repete) extra.push(`RRULE:FREQ=${RR[e.repete]}${e.ate ? ';UNTIL=' + dt(e.ate) : ''}`)
    if (e.pular?.length) extra.push(...e.pular.map(p => e.hora ? `EXDATE:${dt(p)}T${e.hora.replace(':', '')}00` : `EXDATE;VALUE=DATE:${dt(p)}`))
    if (e.nota) extra.push(`DESCRIPTION:${esc(e.nota)}`)
    ev(e.id, e.titulo, e.data, e.hora, extra)
  })
  // pagamentos em aberto dos próximos 12 meses
  for (let i = 0, m = hoje.slice(0, 7); i < 12; i++, m = addM(m, 1))
    Object.entries(itensDoMes(S, m)).forEach(([d, l]) => l.filter(x => x.tipo === 'pag' && !x.pago && d >= hoje).forEach(x =>
      ev(`pag-${x.k}${x.id}-${d}`, `Pagar: ${x.titulo} (R$ ${x.valor.toFixed(2).replace('.', ',')})`, d, '')))
  L.push('END:VCALENDAR')
  return L.join('\r\n')
}

/* ---------- Google Agenda (vinculado em Ajustes) ---------- */
/** O que deve estar na agenda "Buckme" do Google: os eventos + as contas em aberto dos próximos 12 meses (aviso na véspera ao meio-dia). */
export function eventosGoogle(S, hoje) {
  const out = (S.agenda || []).map(e => ({
    id: 'ev-' + e.id, titulo: e.titulo, data: e.data, hora: e.hora || '', repete: e.repete || '', ate: e.ate || '', pular: e.pular || [], nota: e.nota || '',
  }))
  for (let i = 0, m = hoje.slice(0, 7); i < 12; i++, m = addM(m, 1))
    Object.entries(itensDoMes(S, m)).forEach(([d, l]) => l.filter(x => x.tipo === 'pag' && !x.pago && d >= hoje).forEach(x => out.push({
      id: `pag-${x.k}${x.id}-${d}`, titulo: `Pagar: ${x.titulo} (R$ ${x.valor.toFixed(2).replace('.', ',')})`, data: d, nota: x.info + '\nMarque como pago no Buckme.', lembrete: 720,
    })))
  return out
}
