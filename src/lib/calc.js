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

/* ---------- previsão: quanto o Uber precisa render por semana ---------- */
const DIA = 864e5
const diasEntre = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / DIA)
export const somaDias = (d, n) => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10) }

/** Média mensal dos gastos do dia a dia nos últimos 3 meses fechados (sem os gastos do Uber, que já saem do lucro). */
export function mediaGastos(S) {
  const cur = mesAtual()
  const tot = [1, 2, 3].map(i => addM(cur, -i)).map(m => soma(S.gastos.filter(g => !g.uberId && g.data.slice(0, 7) === m))).filter(v => v > 0)
  return tot.length ? tot.reduce((a, b) => a + b, 0) / tot.length : 0
}

/** Médias das últimas semanas do Uber: % de gastos sobre o bruto e lucro por hora. */
export function mediasUber(S) {
  const w = ultimasSemanas(S), b = w.reduce((t, x) => t + x.bruto, 0)
  const g = w.reduce((t, x) => t + (x.comb || 0) + (x.outros || 0), 0), l = w.reduce((t, x) => t + x.lucro, 0), h = w.reduce((t, x) => t + (x.horas || 0), 0)
  return { semanas: w.length, pctGastos: b ? g / b : null, porHora: h ? l / h : null }
}

/**
 * Quanto o Uber precisa pôr nas contas por semana pra pagar tudo até o fim do mês `alvo`.
 * Simula o caixa dia a dia: começa com `caixa` (o que tem hoje), soma o salário no dia que cai,
 * tira cada conta/fatura/parcela no vencimento (atrasadas = hoje) e os gastos do dia a dia distribuídos por dia.
 * O Uber entra a cada 7 dias a partir de hoje. Acha o menor valor semanal que nunca deixa o caixa negativo
 * num vencimento. O que vence antes da 1ª semana fechar e o caixa não cobre vira `urgente`.
 */
export function previsaoUber(S, alvo, { caixa = 0, gastosMes = 0 } = {}) {
  const h = hoje(), cur = mesAtual(), fim = diaMes(alvo, 31), porDia = gastosMes / 30
  const ev = []
  for (let m = cur; m <= alvo; m = addM(m, 1)) {
    contasDoMes(S, m).filter(c => !c.pago && c.valor > 0).forEach(c => {
      const venc = diaMes(m, c.dia)
      ev.push({ tipo: 'conta', desc: c.desc, info: c.info, valor: c.valor, venc, data: venc < h ? h : venc, atrasada: venc < h, mes: m })
    })
    const jaLancou = S.entradas.some(x => x.tipo === 'salario' && x.data.slice(0, 7) === m)
    if (S.config.salario > 0 && !jaLancou) {
      const d = diaMes(m, S.config.diaSalario || 5)
      ev.push({ tipo: 'salario', desc: 'Salário', valor: S.config.salario, venc: d, data: d < h ? h : d, mes: m })
    }
  }
  // mesmo dia: salário entra antes das contas
  ev.sort((a, b) => a.data.localeCompare(b.data) || (a.tipo === 'salario' ? -1 : 1) - (b.tipo === 'salario' ? -1 : 1))

  const contas = ev.filter(e => e.tipo === 'conta'), salarios = ev.filter(e => e.tipo === 'salario')
  const totContas = contas.reduce((t, e) => t + e.valor, 0), totSal = salarios.reduce((t, e) => t + e.valor, 0)
  const semanasAte = d => Math.max(0, Math.floor(diasEntre(h, d) / 7))
  const gastosAte = d => porDia * Math.max(0, diasEntre(h, d))
  const falta = d => ev.reduce((t, e) => e.data <= d ? t + (e.tipo === 'conta' ? e.valor : -e.valor) : t, 0) + gastosAte(d) - caixa

  // pontos de checagem: cada vencimento + o último dia do mês alvo
  const pontos = [...new Set([...contas.map(e => e.data), fim])].sort()
  let urgente = 0 // o que vence antes da 1ª semana do Uber fechar e o caixa não cobre
  pontos.forEach(d => { if (semanasAte(d) === 0) urgente = Math.max(urgente, falta(d)) })

  // req[k] = quanto o Uber precisa ter colocado, no acumulado, até o fim da semana k
  const K = semanasAte(fim), req = Array(K + 1).fill(-Infinity), quem = Array(K + 1).fill(null)
  pontos.forEach(d => { const k = semanasAte(d), v = falta(d) - urgente; if (k && v > req[k]) { req[k] = v; quem[k] = d } })

  // plano com o menor valor semanal possível em cada fase: acha o vencimento que mais aperta,
  // divide igual até ele, e recomeça dali (os valores só caem de uma fase pra outra)
  const plano = Array(K).fill(0), fases = []
  for (let s0 = 0, c = 0; s0 < K;) {
    let best = 0, bk = 0
    for (let k = s0 + 1; k <= K; k++) {
      if (req[k] === -Infinity) continue
      const r = (req[k] - c) / (k - s0)
      if (r > best + 1e-9 || (r > 1e-9 && Math.abs(r - best) <= 1e-9)) { best = r; bk = k }
    }
    if (best <= 1e-9) { if (s0 < K) fases.push({ de: s0 + 1, ate: K, valor: 0 }); break }
    best = Math.ceil(best * 100) / 100 // arredonda pra cima no centavo: nunca falta
    for (let k = s0 + 1; k <= bk; k++) plano[k - 1] = best
    fases.push({ de: s0 + 1, ate: bk, valor: best, aperto: quem[bk] })
    c += best * (bk - s0); s0 = bk
  }
  const acum = k => plano.slice(0, k).reduce((t, v) => t + v, 0)
  const totalUber = acum(K)

  // caixa projetado logo depois de cada evento, seguindo o plano (nunca fica negativo)
  const linha = ev.map(e => ({ ...e, saldo: urgente + acum(semanasAte(e.data)) - falta(e.data) }))
  const semanas = plano.map((valor, i) => {
    const ini = somaDias(h, 7 * i), ate = somaDias(h, 7 * (i + 1))
    return { n: i + 1, ini, ate, valor, acumulado: acum(i + 1), vencem: contas.filter(e => (e.data > ini || (i === 0 && e.data === h)) && e.data <= ate) }
  })
  const depois = contas.filter(e => e.data > somaDias(h, 7 * K))
  const sobraFim = urgente + totalUber - falta(fim)
  return { h, fim, ev, linha, contas, salarios, totContas, totSal, gastosTot: gastosAte(fim), urgente: Math.max(0, urgente), porSemana: plano[0] || 0, maxSemana: Math.max(0, ...plano), fases, plano, K, totalUber, semanas, depois, sobraFim, caixa }
}
