// Avisos no celular (Web Push): inscrever este aparelho, preferências e teste.
const post = (rota, corpo) => fetch('/api/push/' + rota, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })
const chaveBytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0))

export const pushSuportado = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
const ehIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const instalado = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true
/** No iPhone, os avisos só funcionam com o Buckme adicionado à Tela de Início e aberto por lá. */
export const precisaInstalar = () => ehIOS() && !instalado()

async function inscricaoAtual() {
  const reg = await navigator.serviceWorker.ready
  return reg.pushManager.getSubscription()
}

/** { servidor: bool|null, inscrito, prefs, permissao } */
export async function estadoPush() {
  let servidor = null, chave = null
  try { const r = await fetch('/api/push/chave', { credentials: 'same-origin' }); if (r.ok) ({ configurado: servidor, chave } = await r.json()) } catch { /* sem servidor */ }
  const permissao = 'Notification' in window ? Notification.permission : 'default'
  if (!pushSuportado() || !servidor) return { servidor, chave, inscrito: false, prefs: null, permissao }
  const sub = await inscricaoAtual().catch(() => null)
  if (!sub) return { servidor, chave, inscrito: false, prefs: null, permissao }
  const r = await post('status', { endpoint: sub.endpoint }).then(r => r.json()).catch(() => ({}))
  return { servidor, chave, inscrito: !!r.inscrito, prefs: r.prefs, permissao }
}

export async function ativarPush(chave, prefs) {
  if (await Notification.requestPermission() !== 'granted') return { erro: 'permissao' }
  const reg = await navigator.serviceWorker.ready
  let sub = await reg.pushManager.getSubscription()
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveBytes(chave) })
  const r = await post('inscrever', { inscricao: sub.toJSON(), prefs: { ...prefs, tz: Intl.DateTimeFormat().resolvedOptions().timeZone } })
  return r.ok ? { ok: true } : { erro: 'servidor' }
}

export async function salvarPrefsPush(prefs) {
  const sub = await inscricaoAtual()
  if (!sub) return false
  return (await post('prefs', { endpoint: sub.endpoint, prefs: { ...prefs, tz: Intl.DateTimeFormat().resolvedOptions().timeZone } })).ok
}

export async function testarPush() {
  const sub = await inscricaoAtual()
  if (!sub) return 'Este aparelho não está com os avisos ligados'
  const r = await post('testar', { endpoint: sub.endpoint })
  return r.ok ? null : (await r.json().catch(() => ({}))).erro || 'Não deu pra mandar o teste'
}

export async function desativarPush() {
  const sub = await inscricaoAtual()
  if (!sub) return
  await post('sair', { endpoint: sub.endpoint }).catch(() => {})
  await sub.unsubscribe().catch(() => {})
}
