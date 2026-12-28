export const pad = n => String(n).padStart(2, '0')
export const hoje = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
export const mesAtual = () => hoje().slice(0, 7)

export const addM = (m, n) => {
  let [y, mm] = m.split('-').map(Number)
  mm += n - 1; y += Math.floor(mm / 12); mm = ((mm % 12) + 12) % 12
  return `${y}-${pad(mm + 1)}`
}
export const addDias = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10)
export const diaSemana = d => ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][new Date(d + 'T00:00:00Z').getUTCDay()]
export const diffM = (a, b) => {
  const [ay, am] = a.split('-').map(Number), [by, bm] = b.split('-').map(Number)
  return (by - ay) * 12 + bm - am
}

export const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
export const nomeMes = m => { const [y, mm] = m.split('-').map(Number); return `${MESES[mm - 1]} de ${y}` }
export const mesCurto = m => { const [y, mm] = m.split('-').map(Number); return `${MESES[mm - 1].slice(0, 3)}/${String(y).slice(2)}` }
export const mesSo = m => MESES[+m.slice(5) - 1].slice(0, 3).toLowerCase()
export const diaMes = (m, d) => { const [y, mm] = m.split('-').map(Number); return `${m}-${pad(Math.min(d, new Date(y, mm, 0).getDate()))}` }

export const R = v => (+v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const Rk = v => v >= 1000 ? `R$ ${(v / 1000).toFixed(1).replace('.', ',')}k` : `R$ ${Math.round(v)}`
export const num = v => { let s = String(v ?? '').trim(); if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); return parseFloat(s) || 0 }
export const br = v => v ? String(v).replace('.', ',') : ''
export const dBR = d => d ? d.split('-').reverse().join('/') : ''
export const uid = () => Math.random().toString(36).slice(2, 10)
export const soma = a => a.reduce((t, x) => t + (+x.valor || 0), 0)

/** Lê um <form> no submit e devolve os campos como objeto. */
export const formData = e => { e.preventDefault(); return Object.fromEntries(new FormData(e.currentTarget)) }
