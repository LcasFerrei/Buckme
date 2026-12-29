/**
 * Avisos no celular (Web Push, sem serviço de terceiros).
 * Secrets: VAPID_PUBLICA (chave pública, base64url) e VAPID_PRIVADA (a privada, JWK em JSON).
 * Var: VAPID_SUJEITO (endereço do site; os serviços de push pedem um contato).
 * Um cron a cada 15 min (wrangler.jsonc > triggers) chama `rodarAvisos`:
 *  - resumo do dia na hora escolhida: contas vencendo hoje e amanhã, atrasadas e eventos do dia;
 *  - lembrete 1 hora antes de cada evento com hora marcada.
 */
import { itensDoMes } from '../src/lib/agenda.js'
import { migrar } from '../src/lib/state.js'
import { addM } from '../src/lib/format.js'

const enc = new TextEncoder()
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const deB64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0))
const junta = (...partes) => { const out = new Uint8Array(partes.reduce((t, p) => t + p.length, 0)); let i = 0; for (const p of partes) { out.set(p, i); i += p.length } return out }

export const pushConfigurado = env => !!(env.VAPID_PUBLICA && env.VAPID_PRIVADA)

/* ---------- criptografia do Web Push (RFC 8291, aes128gcm) + assinatura VAPID (RFC 8292) ---------- */

async function hkdf(salt, ikm, info, bytes) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, bytes * 8))
}

/** Criptografa a mensagem pra um aparelho (chaves p256dh e auth que o navegador deu na inscrição). */
export async function cifrar(texto, p256dh, auth) {
  const uaPub = deB64u(p256dh), segredo = deB64u(auth)
  const meu = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', meu.publicKey))
  const uaKey = await crypto.subtle.importKey('raw', uaPub, { name: 'ECDH', namedCurve: 'P-256' }, false, [])
  const comum = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, meu.privateKey, 256))
  const ikm = await hkdf(segredo, comum, junta(enc.encode('WebPush: info\0'), uaPub, asPub), 32)
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16)
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12)
  const chave = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt'])
  const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, chave, junta(enc.encode(texto), new Uint8Array([2]))))
  const rs = new Uint8Array([0, 0, 16, 0]) // registro de 4096 bytes
  return junta(salt, rs, new Uint8Array([asPub.length]), asPub, cifrado)
}

async function vapid(env, endpoint) {
  const aud = new URL(endpoint).origin
  const cab = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })))
  const corpo = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: env.VAPID_SUJEITO })))
  const k = await crypto.subtle.importKey('jwk', JSON.parse(env.VAPID_PRIVADA), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'])
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, enc.encode(`${cab}.${corpo}`))
  return `vapid t=${cab}.${corpo}.${b64u(sig)}, k=${env.VAPID_PUBLICA}`
}

/** Manda um aviso. Devolve o status HTTP do serviço de push (404/410 = inscrição morta). */
export async function enviar(env, insc, msg, ttl = 6 * 3600) {
  const r = await fetch(insc.endpoint, {
    method: 'POST',
    headers: { Authorization: await vapid(env, insc.endpoint), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: String(ttl), Urgency: 'normal' },
    body: await cifrar(JSON.stringify(msg), insc.p256dh, insc.auth),
  })
  if (r.status === 404 || r.status === 410) await env.DB.prepare('DELETE FROM push WHERE endpoint = ?1').bind(insc.endpoint).run()
  return r.status
}

/* ---------- rotas ---------- */

const PREFS_PADRAO = { contas: true, eventos: true, hora: 8, tz: 'America/Sao_Paulo', nome: '' }
function lerPrefs(p = {}) {
  const tz = /^[A-Za-z_]+(\/[A-Za-z_+-]+){0,2}$/.test(p.tz || '') ? p.tz : PREFS_PADRAO.tz
  const hora = Number.isInteger(p.hora) && p.hora >= 0 && p.hora <= 23 ? p.hora : PREFS_PADRAO.hora
  return { contas: p.contas !== false, eventos: p.eventos !== false, hora, tz, nome: String(p.nome || '').slice(0, 60) }
}
const ENDPOINT = /^https:\/\/[^\s]{10,900}$/

export async function rotaPush(rota, req, env, json, uid) {
  if (rota === 'GET /api/push/chave') return json({ configurado: pushConfigurado(env), chave: env.VAPID_PUBLICA || null })
  if (!pushConfigurado(env)) return json({ erro: 'Faltam os secrets VAPID_PUBLICA e VAPID_PRIVADA' }, 501)
  const b = await req.json().catch(() => ({}))
  if (rota === 'POST /api/push/inscrever') {
    const s = b.inscricao
    if (!ENDPOINT.test(s?.endpoint || '') || !s.keys?.p256dh || !s.keys?.auth || s.keys.p256dh.length > 200 || s.keys.auth.length > 100) return json({ erro: 'Inscrição inválida' }, 400)
    // o aparelho passa a ser de quem está logado (se trocou de conta, a outra para de receber aqui)
    await env.DB.prepare(`INSERT INTO push (endpoint, p256dh, auth, prefs, criado, usuario_id) VALUES (?1, ?2, ?3, ?4, ?5, ?6)
      ON CONFLICT (endpoint) DO UPDATE SET p256dh = ?2, auth = ?3, prefs = ?4, usuario_id = ?6, ultimo_resumo = NULL`)
      .bind(s.endpoint, s.keys.p256dh, s.keys.auth, JSON.stringify(lerPrefs(b.prefs)), new Date().toISOString(), uid).run()
    return json({ ok: true })
  }
  if (rota === 'POST /api/push/prefs') {
    if (!ENDPOINT.test(b.endpoint || '')) return json({ erro: 'Aparelho inválido' }, 400)
    const r = await env.DB.prepare('UPDATE push SET prefs = ?2 WHERE endpoint = ?1 AND usuario_id = ?3').bind(b.endpoint, JSON.stringify(lerPrefs(b.prefs)), uid).run()
    return json({ ok: true, achou: r.meta.changes > 0 })
  }
  if (rota === 'POST /api/push/status') {
    const l = ENDPOINT.test(b.endpoint || '') ? await env.DB.prepare('SELECT prefs FROM push WHERE endpoint = ?1 AND usuario_id = ?2').bind(b.endpoint, uid).first() : null
    const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM push WHERE usuario_id = ?1').bind(uid).first()
    return json({ inscrito: !!l, prefs: l ? JSON.parse(l.prefs) : null, aparelhos: n })
  }
  if (rota === 'POST /api/push/sair') {
    await env.DB.prepare('DELETE FROM push WHERE endpoint = ?1 AND usuario_id = ?2').bind(String(b.endpoint || ''), uid).run()
    return json({ ok: true })
  }
  if (rota === 'POST /api/push/testar') {
    const l = await env.DB.prepare('SELECT * FROM push WHERE endpoint = ?1 AND usuario_id = ?2').bind(String(b.endpoint || ''), uid).first()
    if (!l) return json({ erro: 'Este aparelho não está com os avisos ligados' }, 404)
    const st = await enviar(env, l, { title: 'Buckme', body: 'Avisos funcionando! É assim que as contas e os eventos vão chegar.', tag: 'teste', url: '/ajustes' }, 600)
    return st < 300 ? json({ ok: true }) : json({ erro: `O serviço de avisos do navegador recusou (${st})` }, 502)
  }
  return null
}

/* ---------- o que avisar ---------- */

const R = v => 'R$ ' + v.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.')
/** Data e hora "de parede" num fuso: { dia: 'AAAA-MM-DD', min: minutos desde 00:00 }. */
function agoraEm(tz, quando = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(quando).map(x => [x.type, x.value]))
  return { dia: `${p.year}-${p.month}-${p.day}`, min: Number(p.hour) * 60 + Number(p.minute) }
}
const amanhaDe = d => new Date(Date.parse(d + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10)
const diasPorMes = (S, ms) => Object.assign({}, ...ms.map(m => itensDoMes(S, m)))

/** Resumo do dia. null se não há nada pra dizer. */
export function resumoDoDia(S, dia, prefs) {
  const m = dia.slice(0, 7), itens = diasPorMes(S, [addM(m, -1), m, addM(m, 1)])
  const amanha = amanhaDe(dia), linhas = []
  let n = 0
  if (prefs.contas) {
    const pag = d => (itens[d] || []).filter(x => x.tipo === 'pag' && !x.pago)
    const atrasadas = Object.keys(itens).filter(d => d < dia && d >= `${addM(m, -1)}-01`).sort().flatMap(pag)
    const hoje = pag(dia), am = pag(amanha)
    if (atrasadas.length) { linhas.push(`Atrasada${atrasadas.length > 1 ? 's' : ''}: ${atrasadas.map(x => `${x.titulo} de ${x.data.slice(8)}/${x.data.slice(5, 7)} ${R(x.valor)}`).join(', ')}`); n += atrasadas.length }
    if (hoje.length) { linhas.push(`Vence hoje: ${hoje.map(x => `${x.titulo} ${R(x.valor)}`).join(', ')}`); n += hoje.length }
    if (am.length) { linhas.push(`Amanhã: ${am.map(x => `${x.titulo} ${R(x.valor)}`).join(', ')}`); n += am.length }
  }
  if (prefs.eventos) {
    const ev = (itens[dia] || []).filter(x => x.tipo === 'evento')
    if (ev.length) { linhas.push(`Hoje: ${ev.map(x => (x.hora ? x.hora + ' ' : '') + x.titulo).join(', ')}`); n += ev.length }
  }
  if (!linhas.length) return null
  const atraso = linhas[0].startsWith('Atrasada')
  return { title: atraso ? 'Buckme · tem conta atrasada' : `Buckme · ${n} ${n === 1 ? 'coisa' : 'coisas'} pra hoje`, body: linhas.join('\n'), tag: 'resumo-' + dia, url: '/agenda' }
}

/** Eventos com hora que começam entre 45 e 60 min depois de `min` (o cron roda a cada 15 min: cada evento cai em uma janela só). */
export function eventosEmUmaHora(S, dia, min) {
  const itens = diasPorMes(S, [dia.slice(0, 7), addM(dia.slice(0, 7), 1)])
  const alvo = [], hm = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m }
  const olhar = (d, base) => (itens[d] || []).filter(x => x.tipo === 'evento' && x.hora).forEach(x => {
    const falta = base + hm(x.hora) - min
    if (falta > 45 && falta <= 60) alvo.push(x)
  })
  olhar(dia, 0); olhar(amanhaDe(dia), 24 * 60) // evento logo depois da meia-noite
  return alvo.map(x => ({ title: `${x.titulo} às ${x.hora}`, body: `Daqui a 1 hora${x.catNome ? ' · ' + x.catNome : ''}${x.ev?.nota ? '\n' + x.ev.nota : ''}`, tag: `ev-${x.id}-${x.data}`, url: '/agenda' }))
}

/** Chamado pelo cron. */
export async function rodarAvisos(env, quando = new Date()) {
  if (!pushConfigurado(env)) return
  const insc = (await env.DB.prepare('SELECT * FROM push WHERE usuario_id IS NOT NULL').all()).results
  if (!insc.length) return
  // os dados de todo mundo que tem aparelho com aviso, numa consulta só
  const linhas = (await env.DB.prepare(
    'SELECT usuario_id, json FROM dados_usuario WHERE json IS NOT NULL AND usuario_id IN (SELECT DISTINCT usuario_id FROM push)').all()).results
  const dados = new Map(linhas.map(l => [l.usuario_id, l.json]))
  const estados = new Map()
  const resumidos = []
  for (const i of insc) {
    if (!dados.has(i.usuario_id)) continue
    if (!estados.has(i.usuario_id)) estados.set(i.usuario_id, migrar(JSON.parse(dados.get(i.usuario_id))))
    const S = estados.get(i.usuario_id)
    const prefs = lerPrefs(JSON.parse(i.prefs)), { dia, min } = agoraEm(prefs.tz, quando)
    const msgs = prefs.eventos ? eventosEmUmaHora(S, dia, min) : []
    // resumo: primeira rodada a partir da hora escolhida (e só uma vez por dia)
    if (min >= prefs.hora * 60 && min < prefs.hora * 60 + 60 && i.ultimo_resumo !== dia) {
      const r = resumoDoDia(S, dia, prefs)
      resumidos.push(env.DB.prepare('UPDATE push SET ultimo_resumo = ?2 WHERE endpoint = ?1').bind(i.endpoint, dia))
      if (r) msgs.unshift(r)
    }
    for (const m of msgs) {
      try { if (await enviar(env, i, m) >= 400) break } catch (e) { console.error('push', e); break }
    }
  }
  if (resumidos.length) await env.DB.batch(resumidos)
}
