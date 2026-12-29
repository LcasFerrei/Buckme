// Vínculo com o Google Agenda: estado compartilhado (status do servidor) + envio da agenda.
import { useEffect, useState } from 'react'

let estado = null // { configurado, vinculado, email, desde, ultimo } | null (ainda não sabe / sem servidor)
const ouvintes = new Set()
const mudar = e => { estado = e; ouvintes.forEach(f => f(e)) }

const api = (metodo, rota, corpo) => fetch('/api/google/' + rota, {
  method: metodo, credentials: 'same-origin', headers: corpo ? { 'Content-Type': 'application/json' } : undefined, body: corpo && JSON.stringify(corpo),
})

export async function atualizarGoogle() {
  try { const r = await api('GET', 'status'); mudar(r.ok ? await r.json() : null) } catch { mudar(null) }
  return estado
}

export function useGoogle() {
  const [g, setG] = useState(estado)
  useEffect(() => { ouvintes.add(setG); if (estado === null) atualizarGoogle(); return () => ouvintes.delete(setG) }, [])
  return g
}

/** Vai pra tela de permissão do Google (o servidor redireciona). */
export const conectarGoogle = () => { location.href = '/api/google/conectar' }

export async function desvincularGoogle() {
  const r = await api('POST', 'desvincular').catch(() => null)
  await atualizarGoogle()
  return !!r?.ok
}

let rodando = null
/** Manda a lista inteira; o servidor só envia o que mudou, em lotes. Devolve { enviados, apagados, erro }. */
export function sincronizarGoogle(eventos) {
  if (rodando) return rodando
  rodando = (async () => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    const tot = { enviados: 0, apagados: 0, erro: null }
    for (let i = 0; i < 40; i++) {
      const r = await api('POST', 'sincronizar', { eventos, tz }).catch(() => null)
      const d = r ? await r.json().catch(() => ({})) : { erro: 'Sem conexão' }
      if (!r?.ok) { tot.erro = d.erro || 'Não deu pra falar com o Google'; if (d.desvinculado) await atualizarGoogle(); break }
      tot.enviados += d.enviados; tot.apagados += d.apagados
      if (d.erro) { tot.erro = d.erro; break }
      if (!d.faltam) break
    }
    if (estado) mudar({ ...estado, ultimo: new Date().toISOString() })
    return tot
  })().finally(() => { rodando = null })
  return rodando
}
