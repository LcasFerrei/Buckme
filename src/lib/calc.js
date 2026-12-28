import { addM, dBR, diffM, diaMes, hoje, mesAtual, num, soma } from './format'
import { CORES } from './constants'

/* ---------- cartão de crédito ---------- */
/** Compra antes do fechamento entra na fatura que fecha no mês; a partir do fechamento, na seguinte. */
export function mesFatura(c, data) {
  const fecha = +data.slice(8) >= c.fech ? addM(data.slice(0, 7), 1) : data.slice(0, 7)
  return c.venc > c.fech ? fecha : addM(fecha, 1)
}
export function itensFatura(S, cid, m) {
  const c = S.cartoes.find(x => x.id === cid), out = []
  S.compras.filter(x => x.cartao === cid).forEach(x => {
    const n = diffM(mesFatura(c, x.data), m)
    if (n >= 0 && n < x.parcelas) out.push({ ...x, n: n + 1, parcela: x.valor / x.parcelas })
  })
  return out
}
export const fatura = (S, cid, m) => itensFatura(S, cid, m).reduce((t, x) => t + x.parcela, 0)
export function faturaAtual(c) { let m = mesAtual(); for (let i = 0; i < 24 && c.pagos[m] != null; i++) m = addM(m, 1); return m }
export const valorFatura = (S, c, m) => c.pagos[m] != null ? c.pagos[m] : fatura(S, c.id, m)
export const fechamentoDe = (c, m) => diaMes(c.venc > c.fech ? m : addM(m, -1), c.fech)
export const statusFatura = (c, m) => c.pagos[m] != null ? 'Paga' : hoje() >= fechamentoDe(c, m) ? 'Fechada' : 'Aberta'
export function limiteUsado(S, c) {
  const ab = faturaAtual(c); let t = 0
  S.compras.filter(x => x.cartao === c.id).forEach(x => {
    const m0 = mesFatura(c, x.data)
    for (let i = 0; i < x.parcelas; i++) { const m = addM(m0, i); if (m >= ab && c.pagos[m] == null) t += x.valor / x.parcelas }
  })
  return t
}
export const corCartao = c => { const p = CORES[c.cor] || CORES.roxo; return { bg: `linear-gradient(135deg,${p[1]} 0%,${p[2]} 100%)`, dk: !!p[3] } }
export function lerCartao(d, c) {
  c.nome = d.nome || c.nome; c.cor = d.cor || 'roxo'
  c.venc = Math.min(31, Math.max(1, parseInt(d.venc) || c.venc || 1))
  let f = parseInt(d.fech); if (!f) { f = c.venc - 7; if (f < 1) f += 30 }
  c.fech = Math.min(31, f); c.limite = num(d.limite); c.final = String(d.final || '').replace(/\D/g, '').slice(-4)
  return c
}

/* ---------- contas e fluxo ---------- */
export function contasDoMes(S, m) {
  const out = []
  S.contas.forEach(c => {
    const pago = c.pagos[m] != null, valor = pago ? c.pagos[m] : c.valor
    if (c.tipo === 'fixa') { if (c.inicio <= m) out.push({ k: 'c', id: c.id, desc: c.desc, valor, dia: c.dia, info: c.cat + ' · fixa', pago }) }
    else if (c.data.slice(0, 7) === m) out.push({ k: 'c', id: c.id, desc: c.desc, valor, dia: +c.data.slice(8), info: c.vencOriginal ? `${c.cat} · antecipada (vencia ${dBR(c.vencOriginal)})` : c.cat, pago })
  })
  S.emprestimos.forEach(e => {
    const n = diffM(e.inicio, m), p = e.pagasAntes + n + 1
    if (n >= 0 && p <= e.total) { const pago = e.pagos[m] != null; out.push({ k: 'e', id: e.id, desc: e.nome, valor: pago ? e.pagos[m] : e.parcela, dia: e.dia, info: `Empréstimo · parcela ${p}/${e.total}`, pago }) }
  })
  S.cartoes.forEach(c => {
    const pago = c.pagos[m] != null, v = pago ? c.pagos[m] : fatura(S, c.id, m)
    if (v > 0 || pago) out.push({ k: 'f', id: c.id, desc: 'Fatura ' + c.nome, valor: v, dia: c.venc, info: `Cartão · fecha dia ${c.fech}`, pago })
  })
  return out.sort((a, b) => a.dia - b.dia)
}

export function resumo(S, m) {
  const ent = S.entradas.filter(x => x.data.slice(0, 7) === m)
  const sal = soma(ent.filter(x => x.tipo === 'salario')), ub = soma(ent.filter(x => x.tipo === 'uber')), ext = soma(ent) - sal - ub
  const g = soma(S.gastos.filter(x => x.data.slice(0, 7) === m))
  const cs = contasDoMes(S, m), pagas = soma(cs.filter(c => c.pago)), aPagar = soma(cs.filter(c => !c.pago))
  const entrou = sal + ub + ext, saiu = g + pagas, saldo = entrou - saiu
  return { sal, ub, ext, g, cs, pagas, aPagar, entrou, saiu, saldo, previsto: saldo - aPagar }
}

/** Marca/desmarca uma conta, parcela de empréstimo ('e') ou fatura ('f') como paga. Muta o rascunho. */
export function togglePago(d, k, id, m) {
  const o = d[{ c: 'contas', e: 'emprestimos', f: 'cartoes' }[k]].find(x => x.id === id)
  if (o.pagos[m] != null) delete o.pagos[m]
  else o.pagos[m] = k === 'e' ? o.parcela : k === 'f' ? fatura(d, o.id, m) : o.valor
}

/* ---------- contas futuras agrupadas (ex.: IPVA 1/3, 2/3, 3/3 num card só) ---------- */
export const nomeSerie = c => c.desc.replace(/\s*\(\d+\/\d+\)$/, '')
export const parcelaSerie = c => (c.desc.match(/\((\d+\/\d+)\)$/) || [])[1] || ''
const chaveSerie = c => c.grupo || nomeSerie(c) + '|' + c.cat
export const contaPaga = c => c.pagos[c.data.slice(0, 7)] != null

/** Séries de contas avulsas que ainda têm alguma parcela futura em aberto. */
export function seriesFuturas(S) {
  const cur = mesAtual(), map = {}
  S.contas.filter(c => c.tipo === 'unica').forEach(c => { (map[chaveSerie(c)] ||= []).push(c) })
  return Object.values(map)
    .filter(itens => itens.some(c => c.data.slice(0, 7) > cur && !contaPaga(c)))
    .map(itens => {
      itens.sort((a, b) => (a.vencOriginal || a.data).localeCompare(b.vencOriginal || b.data))
      const abertas = itens.filter(c => !contaPaga(c))
      return { nome: nomeSerie(itens[0]), cat: itens[0].cat, itens, abertas, falta: soma(abertas), pagas: itens.length - abertas.length, prox: abertas[0]?.data || '9999' }
    })
    .sort((a, b) => a.prox.localeCompare(b.prox))
}

/** Pagar antes do vencimento: a conta passa a sair do caixa de hoje. Muta o rascunho. */
export function anteciparConta(d, id) {
  const x = d.contas.find(c => c.id === id), h = hoje()
  x.vencOriginal = x.data; x.data = h; x.pagos = { [h.slice(0, 7)]: x.valor }
}
export function desfazerAntecipacao(d, id) {
  const x = d.contas.find(c => c.id === id)
  x.data = x.vencOriginal; delete x.vencOriginal; x.pagos = {}
}

/* ---------- caixinhas, uber, empréstimos, moto ---------- */
export const saldoCx = (S, id) => soma(S.movs.filter(x => x.cx === id))
export const ultimasSemanas = (S, n = 4) => [...S.uber].sort((a, b) => b.data.localeCompare(a.data)).slice(0, n)
export const ritmoCx = (S, id) => { const w = ultimasSemanas(S); return w.length ? w.reduce((t, x) => t + (x.dist[id] || 0), 0) / w.length : 0 }
export const restantesEmp = e => e.total - e.pagasAntes - Object.keys(e.pagos).length
export const fimEmp = e => addM(e.inicio, e.total - e.pagasAntes - 1)
export const custoKm = S => S.moto.itens.reduce((t, i) => t + (i.intervalo ? i.custo / i.intervalo : 0), 0)
