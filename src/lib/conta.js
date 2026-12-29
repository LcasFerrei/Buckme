/** Regras da conta que valem igual no app e no servidor (e, depois, no WhatsApp). */

export const SENHA_MIN = 8

export const normEmail = s => String(s || '').trim().toLowerCase()
export const emailValido = s => s.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s)

/**
 * Telefone no formato E.164 (+5585999998888), ou null se não der pra entender.
 * Sem código do país, entende como Brasil (DDD + número). É o mesmo formato que o WhatsApp manda.
 */
export function normTelefone(s) {
  const t = String(s || '').trim()
  if (!t) return null
  const d = t.replace(/\D/g, '')
  if (t.startsWith('+') || t.startsWith('00')) {
    const n = t.startsWith('00') ? d.slice(2) : d
    return /^[1-9]\d{7,14}$/.test(n) ? '+' + n : null
  }
  if (/^[1-9]{2}9?\d{8}$/.test(d)) return '+55' + d // DDD + 8 ou 9 dígitos
  if (/^55[1-9]{2}9?\d{8}$/.test(d)) return '+' + d
  return null
}

/** O que a pessoa digitou no "e-mail ou WhatsApp" do login. */
export function lerLogin(s) {
  const t = String(s || '').trim()
  if (t.includes('@')) { const e = normEmail(t); return emailValido(e) ? { email: e } : null }
  const tel = normTelefone(t)
  return tel ? { telefone: tel } : null
}

/** Mostra +5585999998888 como (85) 99999-8888. */
export function telefoneBonito(t) {
  const m = /^\+55(\d{2})(\d{4,5})(\d{4})$/.exec(t || '')
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : t || ''
}

/** Formata enquanto a pessoa digita: 85999998888 -> (85) 99999-8888. Com "+" na frente, deixa como está. */
export function mascaraTelefone(s) {
  if (s.trim().startsWith('+')) return s
  const d = s.replace(/\D/g, '').slice(0, 11)
  if (d.length <= 2) return d.length ? `(${d}` : ''
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  const meio = d.length === 11 ? 7 : 6
  return `(${d.slice(0, 2)}) ${d.slice(2, meio)}-${d.slice(meio)}`
}

export function problemaSenha(senha) {
  if (senha.length < SENHA_MIN) return `A senha precisa ter pelo menos ${SENHA_MIN} caracteres.`
  if (senha.length > 200) return 'Senha grande demais.'
  if (/^(.)\1+$/.test(senha) || /^(12345678|123456789|1234567890|87654321|senha123|password|qwertyui)$/i.test(senha)) return 'Essa senha é fácil demais de adivinhar.'
  return null
}
