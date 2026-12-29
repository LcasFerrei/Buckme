/**
 * API do Buckme (Cloudflare Worker + D1). O site estático é servido pela própria Cloudflare.
 * Secrets: SENHA (a do login) e CHAVE_SESSAO (assina o cookie; trocar qualquer uma desloga todo mundo).
 * Opcionais: GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET (vincular o Google Agenda, ver worker/google.js).
 */

import { ErroDica, pedirDica } from './dica.js'
import { pushConfigurado, rodarAvisos, rotaPush } from './push.js'
import { callback, conectar, desvincular, googleConfigurado, sincronizar, status as statusGoogle } from './google.js'

const DIAS = 60
const MAX_TENTATIVAS = 10
const JANELA = 15 * 60 * 1000
const MAX_BYTES = 1_900_000 // o D1 aceita até 2 MB por linha

const enc = new TextEncoder()
const json = (corpo, status = 200, headers = {}) =>
  Response.json(corpo, { status, headers: { 'Cache-Control': 'no-store', ...headers } })

const chave = env => crypto.subtle.importKey(
  'raw', enc.encode(`${env.CHAVE_SESSAO}:${env.SENHA}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'])
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('')
const deHex = s => Uint8Array.from(s.match(/../g), h => parseInt(h, 16))

function cookie(req, valor, idade) {
  const seguro = new URL(req.url).protocol === 'https:' ? '; Secure' : ''
  return `sessao=${valor}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${idade}${seguro}`
}

async function logado(req, env) {
  const m = /(?:^|;\s*)sessao=(\d+)\.([0-9a-f]{64})(?:;|$)/.exec(req.headers.get('Cookie') || '')
  if (!m || Number(m[1]) < Date.now()) return false
  return crypto.subtle.verify('HMAC', await chave(env), deHex(m[2]), enc.encode('sessao:' + m[1]))
}

async function login(req, env) {
  const { senha } = await req.json().catch(() => ({}))
  if (typeof senha !== 'string' || senha.length > 500) return json({ erro: 'Senha inválida' }, 400)

  // conta a tentativa antes de conferir, numa operação só, pra não dar pra burlar com pedidos em paralelo
  const ip = req.headers.get('CF-Connecting-IP') || 'local'
  const agora = Date.now()
  const { qtd } = await env.DB.prepare(
    `INSERT INTO tentativas (ip, qtd, expira) VALUES (?1, 1, ?2)
     ON CONFLICT (ip) DO UPDATE SET
       qtd = CASE WHEN expira < ?3 THEN 1 ELSE qtd + 1 END,
       expira = CASE WHEN expira < ?3 THEN ?2 ELSE expira END
     RETURNING qtd`).bind(ip, agora + JANELA, agora).first()
  if (qtd > MAX_TENTATIVAS) return json({ erro: 'Muitas tentativas. Espere 15 minutos.' }, 429)

  const k = await chave(env)
  const certa = await crypto.subtle.sign('HMAC', k, enc.encode('senha:' + env.SENHA))
  if (!await crypto.subtle.verify('HMAC', k, certa, enc.encode('senha:' + senha))) return json({ erro: 'Senha incorreta' }, 401)

  await env.DB.prepare('DELETE FROM tentativas WHERE ip = ?1 OR expira < ?2').bind(ip, agora).run()
  const expira = agora + DIAS * 864e5
  const assinatura = hex(await crypto.subtle.sign('HMAC', k, enc.encode('sessao:' + expira)))
  return json({ ok: true }, 200, { 'Set-Cookie': cookie(req, `${expira}.${assinatura}`, DIAS * 86400) })
}

async function ler(env) {
  const l = await env.DB.prepare('SELECT versao, json, atualizado FROM dados WHERE id = 1').first()
  return { versao: l.versao, atualizado: l.atualizado, dados: l.json ? JSON.parse(l.json) : null }
}

async function gravar(req, env) {
  const { base, dados } = await req.json().catch(() => ({}))
  if (!Number.isInteger(base) || !Array.isArray(dados?.entradas)) return json({ erro: 'Dados inválidos' }, 400)
  const texto = JSON.stringify(dados)
  if (enc.encode(texto).length > MAX_BYTES) return json({ erro: 'Dados grandes demais' }, 413)

  const r = await env.DB.prepare(
    'UPDATE dados SET json = ?1, versao = versao + 1, atualizado = ?2 WHERE id = 1 AND versao = ?3')
    .bind(texto, new Date().toISOString(), base).run()
  if (!r.meta.changes) return json(await ler(env), 409) // outro aparelho salvou antes
  return json({ versao: base + 1 })
}

export default {
  async fetch(req, env) {
    const rota = `${req.method} ${new URL(req.url).pathname}`
    try {
      if (!env.SENHA || !env.CHAVE_SESSAO) return json({ erro: 'Faltam os secrets SENHA e CHAVE_SESSAO' }, 500)
      if (rota === 'POST /api/login') return await login(req, env)
      // volta do Google: chega sem o cookie (SameSite), por isso a checagem é pelo `state` assinado
      if (rota === 'GET /api/google/callback') return googleConfigurado(env) ? await callback(req, env, chave) : json({ erro: 'Google não configurado' }, 404)
      if (rota === 'POST /api/sair') return json({ ok: true }, 200, { 'Set-Cookie': cookie(req, '', 0) })
      if (!await logado(req, env)) return json({ erro: 'Entre com a senha' }, 401)
      if (rota === 'GET /api/dados') return json(await ler(env))
      if (rota === 'GET /api/dica') return json({ configurado: !!env.ANTHROPIC_API_KEY })
      if (rota === 'POST /api/dica') return json(await pedirDica(req, env))
      if (rota === 'PUT /api/dados') return await gravar(req, env)
      if (rota.includes(' /api/push/')) { const r = await rotaPush(rota, req, env, json); if (r) return r }
      if (rota.includes(' /api/google/')) {
        if (rota === 'GET /api/google/status') return json(await statusGoogle(env))
        if (!googleConfigurado(env)) return json({ erro: 'Faltam os secrets GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET' }, 501)
        if (rota === 'GET /api/google/conectar') return await conectar(req, env, chave)
        if (rota === 'POST /api/google/desvincular') return json(await desvincular(env))
        if (rota === 'POST /api/google/sincronizar') { const r = await sincronizar(req, env); return json(r.corpo, r.status) }
      }
      return json({ erro: 'Não encontrado' }, 404)
    } catch (e) {
      if (e instanceof ErroDica) return json({ erro: e.message }, e.status)
      console.error(e)
      return json({ erro: 'Erro no servidor' }, 500)
    }
  },
  // a cada 15 min: resumo do dia na hora escolhida e lembrete 1 hora antes dos eventos
  async scheduled(evento, env, ctx) {
    if (pushConfigurado(env)) ctx.waitUntil(rodarAvisos(env, new Date(evento.scheduledTime)))
  },
}
