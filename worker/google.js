/**
 * Google Agenda: vincular a conta (OAuth, feito aqui no servidor) e enviar os eventos pra uma agenda "Buckme".
 * Secrets: GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET (Google Cloud > Credenciais > ID do cliente OAuth, tipo "Aplicativo da Web").
 * URI de redirecionamento autorizado: https://<site>/api/google/callback
 *
 * Escopo calendar.app.created: o app só enxerga e mexe nas agendas que ele mesmo criou. As outras agendas da pessoa ficam de fora.
 */

const ESCOPO = 'openid email https://www.googleapis.com/auth/calendar.app.created'
const API = 'https://www.googleapis.com/calendar/v3'
const VALIDADE_STATE = 10 * 60 * 1000
const MAX_CHAMADAS = 40 // o Worker grátis permite 50 chamadas externas por pedido; o resto vai no próximo

const enc = new TextEncoder()
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('')
const deHex = s => Uint8Array.from(s.match(/../g), h => parseInt(h, 16))
const sha = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s))).slice(0, 32)

export const googleConfigurado = env => !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET)
const retorno = req => new URL('/api/google/callback', req.url).toString()
const voltar = (req, r) => Response.redirect(new URL('/ajustes?google=' + r, req.url).toString(), 302)

async function form(url, campos) {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(campos) })
  return { ok: r.ok, status: r.status, dados: await r.json().catch(() => ({})) }
}

/* ---------- vincular ---------- */

/** Manda a pessoa pra tela de permissão do Google. `state` assinado: o callback chega sem o cookie (vem de outro site). */
export async function conectar(req, env, chave, uid) {
  const ts = Date.now()
  const sig = hex(await crypto.subtle.sign('HMAC', await chave(env), enc.encode(`google:${uid}.${ts}`)))
  const u = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  u.search = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID, redirect_uri: retorno(req), response_type: 'code', scope: ESCOPO,
    access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true', state: `${uid}.${ts}.${sig}`,
  })
  return Response.redirect(u.toString(), 302)
}

export async function callback(req, env, chave) {
  const q = new URL(req.url).searchParams
  if (q.get('error')) return voltar(req, 'cancelado')
  const m = /^(\d+)\.(\d+)\.([0-9a-f]{64})$/.exec(q.get('state') || '')
  if (!m || Date.now() - Number(m[2]) > VALIDADE_STATE ||
    !await crypto.subtle.verify('HMAC', await chave(env), deHex(m[3]), enc.encode(`google:${m[1]}.${m[2]}`))) return voltar(req, 'invalido')
  const uid = Number(m[1])

  const t = await form('https://oauth2.googleapis.com/token', {
    code: q.get('code') || '', client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET,
    redirect_uri: retorno(req), grant_type: 'authorization_code',
  })
  if (!t.ok || !t.dados.refresh_token) return voltar(req, 'erro')
  if (!String(t.dados.scope || '').includes('calendar.app.created')) return voltar(req, 'sem-permissao')

  let email = ''
  try { email = JSON.parse(atob(t.dados.id_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).email || '' } catch { /* sem e-mail: segue */ }

  // vincular de novo: a agenda antiga some junto com o vínculo antigo
  await desfazer(env, uid, false)
  const cal = await fetch(`${API}/calendars`, {
    method: 'POST', headers: { Authorization: 'Bearer ' + t.dados.access_token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ summary: 'Buckme', description: 'Eventos e contas do Buckme', timeZone: 'America/Sao_Paulo' }),
  })
  const c = await cal.json().catch(() => ({}))
  if (!cal.ok || !c.id) return voltar(req, 'erro')

  await env.DB.batch([
    env.DB.prepare('DELETE FROM google_eventos WHERE usuario_id = ?1').bind(uid),
    env.DB.prepare(`INSERT OR REPLACE INTO google (usuario_id, refresh, acesso, acesso_expira, email, calendario, vinculado) VALUES (?7, ?1, ?2, ?3, ?4, ?5, ?6)`)
      .bind(t.dados.refresh_token, t.dados.access_token, Date.now() + (t.dados.expires_in - 60) * 1000, email, c.id, new Date().toISOString(), uid),
  ])
  return voltar(req, 'ok')
}

export async function status(env, uid) {
  const g = await env.DB.prepare('SELECT email, vinculado, ultimo_sync FROM google WHERE usuario_id = ?1').bind(uid).first().catch(() => null)
  return { configurado: googleConfigurado(env), vinculado: !!g, email: g?.email || '', desde: g?.vinculado || '', ultimo: g?.ultimo_sync || '' }
}

class SemVinculo extends Error {}

/** Token de acesso válido (renova com o refresh quando vence). */
async function acesso(env, g, conta) {
  if (g.acesso && g.acesso_expira > Date.now()) return g.acesso
  conta.n++
  const t = await form('https://oauth2.googleapis.com/token', {
    client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, refresh_token: g.refresh, grant_type: 'refresh_token',
  })
  if (t.dados.error === 'invalid_grant') { await desfazer(env, g.usuario_id, false); throw new SemVinculo() } // a pessoa tirou o acesso no Google
  if (!t.ok) throw new Error('Google não renovou o acesso: ' + (t.dados.error || t.status))
  g.acesso = t.dados.access_token; g.acesso_expira = Date.now() + (t.dados.expires_in - 60) * 1000
  await env.DB.prepare('UPDATE google SET acesso = ?1, acesso_expira = ?2 WHERE usuario_id = ?3').bind(g.acesso, g.acesso_expira, g.usuario_id).run()
  return g.acesso
}

/** Tira o vínculo. `apagarAgenda`: apaga também a agenda "Buckme" do Google e revoga a permissão. */
async function desfazer(env, uid, apagarAgenda) {
  const g = await env.DB.prepare('SELECT * FROM google WHERE usuario_id = ?1').bind(uid).first().catch(() => null)
  if (!g) return
  if (apagarAgenda) {
    try {
      const tk = await acesso(env, g, { n: 0 })
      await fetch(`${API}/calendars/${encodeURIComponent(g.calendario)}`, { method: 'DELETE', headers: { Authorization: 'Bearer ' + tk } })
    } catch { /* sem acesso: a agenda fica lá, a pessoa apaga na mão */ }
    await form('https://oauth2.googleapis.com/revoke', { token: g.refresh }).catch(() => {})
  }
  await env.DB.batch([env.DB.prepare('DELETE FROM google WHERE usuario_id = ?1').bind(uid), env.DB.prepare('DELETE FROM google_eventos WHERE usuario_id = ?1').bind(uid)])
}

export async function desvincular(env, uid) { await desfazer(env, uid, true); return { ok: true } }

/* ---------- enviar ---------- */

// ids no Google: só 0-9 e a-v, de 5 a 1024 letras
const idGoogle = id => 'bk' + hex(enc.encode(id))
const compacta = d => d.replace(/-/g, '')
const diaSeguinte = d => new Date(Date.parse(d + 'T00:00:00Z') + 864e5).toISOString().slice(0, 10)
const FREQ = { semanal: 'WEEKLY', mensal: 'MONTHLY', anual: 'YEARLY' }
const DATA = /^\d{4}-\d{2}-\d{2}$/, HORA = /^\d{2}:\d{2}$/

function corpoEvento(e, tz) {
  const b = { summary: String(e.titulo).slice(0, 300), description: e.nota ? String(e.nota).slice(0, 2000) : undefined }
  if (e.hora) {
    const [h, mi] = e.hora.split(':').map(Number), fim = h >= 23 ? '23:59' : `${String(h + 1).padStart(2, '0')}:${String(mi).padStart(2, '0')}`
    b.start = { dateTime: `${e.data}T${e.hora}:00`, timeZone: tz }
    b.end = { dateTime: `${e.data}T${fim}:00`, timeZone: tz }
  } else { b.start = { date: e.data }; b.end = { date: diaSeguinte(e.data) } }
  if (FREQ[e.repete]) {
    b.recurrence = [`RRULE:FREQ=${FREQ[e.repete]}${e.ate ? ';UNTIL=' + compacta(e.ate) + (e.hora ? 'T235959Z' : '') : ''}`]
    for (const p of e.pular || []) b.recurrence.push(e.hora ? `EXDATE;TZID=${tz}:${compacta(p)}T${e.hora.replace(':', '')}00` : `EXDATE;VALUE=DATE:${compacta(p)}`)
  }
  if (e.lembrete) b.reminders = { useDefault: false, overrides: [{ method: 'popup', minutes: e.lembrete }] }
  return b
}

function validar(lista) {
  if (!Array.isArray(lista) || lista.length > 3000) return false
  return lista.every(e => e && typeof e.id === 'string' && e.id.length <= 200 && typeof e.titulo === 'string' && DATA.test(e.data) &&
    (!e.hora || HORA.test(e.hora)) && (!e.ate || DATA.test(e.ate)) && (!e.pular || (Array.isArray(e.pular) && e.pular.every(p => DATA.test(p)))))
}

/**
 * Recebe a lista completa do que deve estar na agenda e acerta o Google: cria/atualiza o que mudou e apaga o que saiu.
 * Faz no máximo MAX_CHAMADAS por pedido; devolve `faltam` > 0 pra o app chamar de novo.
 */
export async function sincronizar(req, env, uid) {
  const { eventos, tz: tzPedido } = await req.json().catch(() => ({}))
  if (!validar(eventos)) return { status: 400, corpo: { erro: 'Lista de eventos inválida' } }
  const tz = /^[A-Za-z_]+(\/[A-Za-z_+-]+){0,2}$/.test(tzPedido || '') ? tzPedido : 'America/Sao_Paulo'
  const g = await env.DB.prepare('SELECT * FROM google WHERE usuario_id = ?1').bind(uid).first()
  if (!g) return { status: 409, corpo: { erro: 'Conta do Google não vinculada' } }

  const querer = new Map()
  for (const e of eventos) { const corpo = corpoEvento(e, tz), id = idGoogle(e.id); querer.set(id, { corpo: { ...corpo, id }, hash: await sha(JSON.stringify(corpo)) }) }
  const temos = new Map((await env.DB.prepare('SELECT id, hash FROM google_eventos WHERE usuario_id = ?1').bind(uid).all()).results.map(r => [r.id, r.hash]))
  const mandar = [...querer].filter(([id, x]) => temos.get(id) !== x.hash)
  const tirar = [...temos.keys()].filter(id => !querer.has(id))

  const conta = { n: 0 }, salvar = [], base = `${API}/calendars/${encodeURIComponent(g.calendario)}/events`
  let tk
  try { tk = await acesso(env, g, conta) } catch (e) {
    if (e instanceof SemVinculo) return { status: 409, corpo: { erro: 'O acesso ao Google foi retirado. Vincule de novo em Ajustes.', desvinculado: true } }
    throw e
  }
  const chamar = (url, method, corpo) => { conta.n++; return fetch(url, { method, headers: { Authorization: 'Bearer ' + tk, 'Content-Type': 'application/json' }, body: corpo && JSON.stringify(corpo) }) }

  let enviados = 0, apagados = 0, erro = null
  for (const [id, x] of mandar) {
    if (conta.n + 2 > MAX_CHAMADAS) break
    let r = temos.has(id) ? await chamar(`${base}/${id}`, 'PUT', { ...x.corpo, status: 'confirmed' }) : await chamar(base, 'POST', x.corpo)
    if (r.status === 409) r = await chamar(`${base}/${id}`, 'PUT', { ...x.corpo, status: 'confirmed' }) // id já usado (ex.: apagado no Google)
    else if (r.status === 404 && temos.has(id)) r = await chamar(base, 'POST', x.corpo) // apagado no Google: cria de novo
    if (r.status === 404) { erro = 'A agenda "Buckme" sumiu do Google. Desvincule e vincule de novo em Ajustes.'; break }
    if (!r.ok) { erro = `Google recusou "${x.corpo.summary}" (${r.status})`; if (r.status === 403 || r.status === 429) break; continue }
    salvar.push(env.DB.prepare('INSERT OR REPLACE INTO google_eventos (usuario_id, id, hash) VALUES (?3, ?1, ?2)').bind(id, x.hash, uid)); enviados++
  }
  for (const id of tirar) {
    if (conta.n + 1 > MAX_CHAMADAS) break
    const r = await chamar(`${base}/${id}`, 'DELETE')
    if (r.ok || r.status === 404 || r.status === 410) { salvar.push(env.DB.prepare('DELETE FROM google_eventos WHERE usuario_id = ?2 AND id = ?1').bind(id, uid)); apagados++ }
    else if (r.status === 403 || r.status === 429) break
  }
  salvar.push(env.DB.prepare('UPDATE google SET ultimo_sync = ?1 WHERE usuario_id = ?2').bind(new Date().toISOString(), uid))
  await env.DB.batch(salvar)
  const faltam = mandar.length + tirar.length - enviados - apagados
  return { status: 200, corpo: { enviados, apagados, faltam: erro ? 0 : faltam, erro } }
}
