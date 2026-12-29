/**
 * API do Buckme (Cloudflare Worker + D1). O site estático é servido pela própria Cloudflare.
 * Contas de usuário (worker/contas.js): cada pessoa tem os próprios dados, Google e avisos.
 * Secrets: CHAVE_SESSAO (assina o cookie; trocar desloga todo mundo).
 *   SENHA: a senha única de antes das contas. Só serve pra trazer aqueles dados pra uma conta; depois pode apagar.
 * Opcionais: GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET (vincular o Google Agenda, ver worker/google.js).
 */

import { chave, cookieSair, rotaConta, rotaContaLogada, usuarioDaSessao } from './contas.js'
import { ErroDica, pedirDica } from './dica.js'
import { pushConfigurado, rodarAvisos, rotaPush } from './push.js'
import { callback, conectar, desvincular, googleConfigurado, sincronizar, status as statusGoogle } from './google.js'

const MAX_BYTES = 1_900_000 // o D1 aceita até 2 MB por linha

const enc = new TextEncoder()
const json = (corpo, status = 200, headers = {}) =>
  Response.json(corpo, { status, headers: { 'Cache-Control': 'no-store', ...headers } })

async function ler(env, uid) {
  const l = await env.DB.prepare('SELECT versao, json, atualizado FROM dados_usuario WHERE usuario_id = ?1').bind(uid).first()
  return { uid, versao: l.versao, atualizado: l.atualizado, dados: l.json ? JSON.parse(l.json) : null }
}

async function gravar(req, env, uid) {
  const { base, dados } = await req.json().catch(() => ({}))
  if (!Number.isInteger(base) || !Array.isArray(dados?.entradas)) return json({ erro: 'Dados inválidos' }, 400)
  const texto = JSON.stringify(dados)
  if (enc.encode(texto).length > MAX_BYTES) return json({ erro: 'Dados grandes demais' }, 413)

  const r = await env.DB.prepare(
    'UPDATE dados_usuario SET json = ?1, versao = versao + 1, atualizado = ?2 WHERE usuario_id = ?3 AND versao = ?4')
    .bind(texto, new Date().toISOString(), uid, base).run()
  if (!r.meta.changes) return json(await ler(env, uid), 409) // outro aparelho salvou antes
  return json({ versao: base + 1 })
}

export default {
  async fetch(req, env) {
    const rota = `${req.method} ${new URL(req.url).pathname}`
    try {
      if (!env.CHAVE_SESSAO) return json({ erro: 'Falta o secret CHAVE_SESSAO' }, 500)
      const publica = await rotaConta(rota, req, env)
      if (publica) return publica
      // volta do Google: chega sem o cookie (SameSite), por isso a pessoa vem no `state` assinado
      if (rota === 'GET /api/google/callback') return googleConfigurado(env) ? await callback(req, env, chave) : json({ erro: 'Google não configurado' }, 404)

      const u = await usuarioDaSessao(req, env)
      if (!u) return json({ erro: 'Entre na sua conta' }, 401, { 'Set-Cookie': cookieSair(req) })
      const conta = await rotaContaLogada(rota, req, env, u)
      if (conta) return conta
      if (rota === 'GET /api/dados') return json(await ler(env, u.id))
      if (rota === 'PUT /api/dados') return await gravar(req, env, u.id)
      if (rota === 'GET /api/dica') return json({ configurado: !!env.ANTHROPIC_API_KEY })
      if (rota === 'POST /api/dica') return json(await pedirDica(req, env, u.id))
      if (rota.includes(' /api/push/')) { const r = await rotaPush(rota, req, env, json, u.id); if (r) return r }
      if (rota.includes(' /api/google/')) {
        if (rota === 'GET /api/google/status') return json(await statusGoogle(env, u.id))
        if (!googleConfigurado(env)) return json({ erro: 'Faltam os secrets GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET' }, 501)
        if (rota === 'GET /api/google/conectar') return await conectar(req, env, chave, u.id)
        if (rota === 'POST /api/google/desvincular') return json(await desvincular(env, u.id))
        if (rota === 'POST /api/google/sincronizar') { const r = await sincronizar(req, env, u.id); return json(r.corpo, r.status) }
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
