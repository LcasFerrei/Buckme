/**
 * Contas: cadastro, login, sessão e a passagem dos dados de antes das contas (os da senha única) pra uma conta.
 *
 * Pensado pra o WhatsApp também: a conta é achada pelo e-mail OU pelo telefone (E.164). Um bot pode criar a conta
 * só com telefone e nome (origem 'whatsapp', sem senha) usando `criarUsuario`; a pessoa põe e-mail e senha depois pra usar o site.
 */

import { emailValido, lerLogin, normEmail, normTelefone, problemaSenha } from '../src/lib/conta.js'

const DIAS = 60
const ITERACOES = 100_000 // o máximo que o PBKDF2 do Worker aceita; fica gravado em cada senha, então dá pra mudar depois
const enc = new TextEncoder()
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('')
const deHex = s => Uint8Array.from(s.match(/../g), h => parseInt(h, 16))
const b64 = u => btoa(String.fromCharCode(...u))
const deB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0))

/** Chave que assina o cookie de sessão e o `state` do Google. Trocar CHAVE_SESSAO desloga todo mundo. */
export const chave = env => crypto.subtle.importKey(
  'raw', enc.encode('buckme:' + env.CHAVE_SESSAO), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'])

/* ---------- limite de tentativas ---------- */

/**
 * Soma 1 no contador `nome` e diz se passou de `max` dentro da janela. Conta antes de conferir qualquer coisa,
 * numa operação só, pra não dar pra burlar com pedidos em paralelo.
 */
export async function passouDoLimite(env, nome, max, janela) {
  const agora = Date.now()
  const { qtd } = await env.DB.prepare(
    `INSERT INTO tentativas (ip, qtd, expira) VALUES (?1, 1, ?2)
     ON CONFLICT (ip) DO UPDATE SET
       qtd = CASE WHEN expira < ?3 THEN 1 ELSE qtd + 1 END,
       expira = CASE WHEN expira < ?3 THEN ?2 ELSE expira END
     RETURNING qtd`).bind(nome, agora + janela, agora).first()
  return qtd > max
}
const ipDe = req => req.headers.get('CF-Connecting-IP') || 'local'

/* ---------- senha ---------- */

async function derivar(senha, sal, iteracoes) {
  const k = await crypto.subtle.importKey('raw', enc.encode(senha), 'PBKDF2', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: iteracoes }, k, 256))
}

export async function gerarHash(senha) {
  const sal = crypto.getRandomValues(new Uint8Array(16))
  return `pbkdf2-sha256$${ITERACOES}$${b64(sal)}$${b64(await derivar(senha, sal, ITERACOES))}`
}

// usado quando a conta não existe, pra resposta demorar o mesmo tanto (não entrega quem tem conta pelo tempo)
const HASH_FALSO = `pbkdf2-sha256$${ITERACOES}$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=`

async function senhaConfere(senha, guardado) {
  const [tipo, it, sal, hash] = String(guardado || HASH_FALSO).split('$')
  if (tipo !== 'pbkdf2-sha256') return false
  const a = await derivar(senha, deB64(sal), Number(it)), b = deB64(hash)
  let dif = a.length ^ b.length
  for (let i = 0; i < a.length; i++) dif |= a[i] ^ (b[i] ?? 0)
  return dif === 0 && !!guardado
}

/** Confere a senha única de antes das contas (secret SENHA), sem vazar nada pelo tempo. */
async function senhaAntigaConfere(env, senha) {
  if (!env.SENHA || typeof senha !== 'string') return false
  const k = await chave(env)
  const certa = await crypto.subtle.sign('HMAC', k, enc.encode('antiga:' + env.SENHA))
  return crypto.subtle.verify('HMAC', k, certa, enc.encode('antiga:' + senha))
}

/* ---------- sessão ---------- */

function cookie(req, valor, idade) {
  const seguro = new URL(req.url).protocol === 'https:' ? '; Secure' : ''
  return `sessao=${valor}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${idade}${seguro}`
}
export const cookieSair = req => cookie(req, '', 0)

async function abrirSessao(req, env, u) {
  const expira = Date.now() + DIAS * 864e5
  const corpo = `${u.id}.${u.sessoes}.${expira}`
  const sig = hex(await crypto.subtle.sign('HMAC', await chave(env), enc.encode('sessao:' + corpo)))
  return cookie(req, `${corpo}.${sig}`, DIAS * 86400)
}

/** A pessoa logada, ou null. */
export async function usuarioDaSessao(req, env) {
  const m = /(?:^|;\s*)sessao=(\d+)\.(\d+)\.(\d+)\.([0-9a-f]{64})(?:;|$)/.exec(req.headers.get('Cookie') || '')
  if (!m || Number(m[3]) < Date.now()) return null
  const ok = await crypto.subtle.verify('HMAC', await chave(env), deHex(m[4]), enc.encode(`sessao:${m[1]}.${m[2]}.${m[3]}`))
  if (!ok) return null
  const u = await env.DB.prepare('SELECT id, nome, email, telefone, plano, sessoes FROM usuarios WHERE id = ?1').bind(Number(m[1])).first()
  return u && u.sessoes === Number(m[2]) ? u : null
}

export const publico = u => ({ id: u.id, nome: u.nome, email: u.email, telefone: u.telefone, plano: u.plano })

/* ---------- criar conta ---------- */

class ErroConta extends Error { constructor(msg, status = 400) { super(msg); this.status = status } }

/**
 * Cria a conta e a linha de dados dela. Serve pro site e, depois, pro WhatsApp (origem 'whatsapp', sem e-mail nem senha).
 * Lança ErroConta se o e-mail ou o telefone já tiverem dono.
 */
export async function criarUsuario(env, { nome, email = null, telefone = null, senha = null, origem = 'site', telefoneOk = false }) {
  const hash = senha ? await gerarHash(senha) : null
  try {
    const u = await env.DB.prepare(
      `INSERT INTO usuarios (nome, email, telefone, telefone_ok, senha, origem, criado) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
       RETURNING id, nome, email, telefone, plano, sessoes`)
      .bind(nome, email, telefone, telefoneOk ? 1 : 0, hash, origem, new Date().toISOString()).first()
    await env.DB.prepare('INSERT INTO dados_usuario (usuario_id, versao) VALUES (?1, 0)').bind(u.id).run()
    return u
  } catch (e) {
    const t = String(e?.message || e)
    if (t.includes('usuarios.email')) throw new ErroConta('Já existe uma conta com esse e-mail. Entre com ela.', 409)
    if (t.includes('usuarios.telefone')) throw new ErroConta('Esse WhatsApp já está em outra conta.', 409)
    throw e
  }
}

/* ---------- dados de antes das contas ---------- */

/** Há dados da senha única esperando dono? */
export async function temDadosAntigos(env) {
  if (!env.SENHA) return false
  const l = await env.DB.prepare('SELECT json IS NOT NULL AS tem FROM dados WHERE id = 1').first().catch(() => null)
  return !!l?.tem
}

/** Passa os dados antigos (e os aparelhos com avisos ligados) pra conta `uid` e esvazia a tabela antiga. */
async function trazerAntigos(env, uid) {
  const l = await env.DB.prepare('SELECT json FROM dados WHERE id = 1').first()
  if (!l?.json) throw new ErroConta('Os dados antigos já foram levados pra uma conta.', 409)
  const agora = new Date().toISOString()
  const [, , mudou] = await env.DB.batch([
    env.DB.prepare('UPDATE dados_usuario SET json = ?2, versao = versao + 1, atualizado = ?3 WHERE usuario_id = ?1').bind(uid, l.json, agora),
    env.DB.prepare('UPDATE push SET usuario_id = ?1 WHERE usuario_id IS NULL').bind(uid),
    env.DB.prepare('UPDATE dados SET json = NULL, versao = versao + 1, atualizado = ?1 WHERE id = 1 AND json IS NOT NULL').bind(agora),
  ])
  return mudou
}

/* ---------- rotas ---------- */

const json = (corpo, status = 200, headers = {}) => Response.json(corpo, { status, headers: { 'Cache-Control': 'no-store', ...headers } })
const MIN = 60 * 1000

/** Rotas que funcionam sem estar logado. Devolve null se a rota não é daqui. */
export async function rotaConta(rota, req, env) {
  try {
    if (rota === 'POST /api/cadastro') return await cadastro(req, env)
    if (rota === 'POST /api/entrar') return await entrar(req, env)
    if (rota === 'POST /api/sair') return json({ ok: true }, 200, { 'Set-Cookie': cookieSair(req) })
  } catch (e) {
    if (e instanceof ErroConta) return json({ erro: e.message }, e.status)
    throw e
  }
  return null
}

async function cadastro(req, env) {
  const b = await req.json().catch(() => ({}))
  const nome = String(b.nome || '').trim().replace(/\s+/g, ' ')
  const email = normEmail(b.email)
  const telefone = b.telefone ? normTelefone(b.telefone) : null
  const senha = typeof b.senha === 'string' ? b.senha : ''

  if (nome.length < 2 || nome.length > 60) return json({ erro: 'Diga seu nome (até 60 letras).', campo: 'nome' }, 400)
  if (!emailValido(email)) return json({ erro: 'E-mail inválido.', campo: 'email' }, 400)
  if (b.telefone && !telefone) return json({ erro: 'WhatsApp inválido. Use DDD + número.', campo: 'telefone' }, 400)
  const ruim = problemaSenha(senha)
  if (ruim) return json({ erro: ruim, campo: 'senha' }, 400)

  if (await passouDoLimite(env, 'cadastro:' + ipDe(req), 5, 60 * MIN)) return json({ erro: 'Muitas contas criadas daqui. Espere uma hora.' }, 429)

  const u = await criarUsuario(env, { nome, email, telefone, senha })
  return json({ usuario: publico(u) }, 201, { 'Set-Cookie': await abrirSessao(req, env, u) })
}

async function entrar(req, env) {
  const b = await req.json().catch(() => ({}))
  const quem = lerLogin(b.login)
  const senha = typeof b.senha === 'string' ? b.senha : ''
  if (!quem) return json({ erro: 'Digite seu e-mail ou o número do WhatsApp.', campo: 'login' }, 400)
  if (!senha || senha.length > 200) return json({ erro: 'Digite a senha.', campo: 'senha' }, 400)

  const ip = ipDe(req), alvo = 'login:' + (quem.email || quem.telefone)
  if (await passouDoLimite(env, 'ip:' + ip, 10, 15 * MIN) | await passouDoLimite(env, alvo, 10, 15 * MIN))
    return json({ erro: 'Muitas tentativas. Espere 15 minutos.' }, 429)

  const u = await env.DB.prepare(`SELECT id, nome, email, telefone, plano, sessoes, senha FROM usuarios WHERE ${quem.email ? 'email' : 'telefone'} = ?1`)
    .bind(quem.email || quem.telefone).first()
  if (!await senhaConfere(senha, u?.senha)) {
    if (u && !u.senha) return json({ erro: 'Essa conta foi criada pelo WhatsApp e ainda não tem senha.' }, 401)
    return json({ erro: 'E-mail, WhatsApp ou senha não conferem.' }, 401)
  }
  await env.DB.prepare('DELETE FROM tentativas WHERE ip IN (?1, ?2) OR expira < ?3').bind('ip:' + ip, alvo, Date.now()).run()
  return json({ usuario: publico(u) }, 200, { 'Set-Cookie': await abrirSessao(req, env, u) })
}

/** Rotas de quem já está logado. */
export async function rotaContaLogada(rota, req, env, u) {
  try {
    if (rota === 'GET /api/eu') return json({ usuario: publico(u), dadosAntigos: await temDadosAntigos(env) })
    if (rota === 'POST /api/conta/dados-antigos') {
      const b = await req.json().catch(() => ({}))
      if (await passouDoLimite(env, 'antiga:' + u.id, 5, 60 * MIN)) return json({ erro: 'Muitas tentativas. Espere uma hora.' }, 429)
      if (!await temDadosAntigos(env)) return json({ erro: 'Não há dados antigos pra trazer.' }, 404)
      if (!await senhaAntigaConfere(env, b.senha)) return json({ erro: 'Senha antiga incorreta.' }, 401)
      await trazerAntigos(env, u.id)
      return json({ ok: true })
    }
  } catch (e) {
    if (e instanceof ErroConta) return json({ erro: e.message }, e.status)
    throw e
  }
  return null
}
